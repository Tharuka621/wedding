import 'server-only';
import { nanoid } from 'nanoid';
import { execute, query, queryOne, transaction } from './pool';

// All app data lives in one MySQL-compatible database (TiDB Cloud in production, MySQL locally).
// The schema is in ./schema.sql and is applied with `npm run db:setup`.
// Every method is async: callers must await it.

const now = () => new Date().toISOString();
const USER_COLUMNS = 'id,name,email,phone,provider,role,plan,plan_until,status,created_at,last_login_at,admin_notes,is_demo';

function asInvitation(row) {
    if (!row)
        return null;
    const data = JSON.parse(String(row.data));
    return {
        id: String(row.id), userId: String(row.owner_id), templateId: String(row.template_id),
        title: data.title, customData: data.customData, type: row.type,
        slug: String(row.slug ?? ''), createdAt: String(row.created_at), status: row.status,
        suspendedReason: row.suspended_reason == null ? undefined : String(row.suspended_reason), lastEditedByAdmin: Number(row.last_edited_by_admin) === 1,
        updatedAt: String(row.updated_at ?? row.created_at),
    };
}
function asCustomTemplate(row) {
    return { id: String(row.id), name: String(row.name), category: String(row.category), description: String(row.description), colors: JSON.parse(String(row.colors)), createdAt: String(row.created_at), updatedAt: String(row.updated_at) };
}
function asGuest(row) {
    if (!row)
        return null;
    const code = String(row.code ?? '');
    return {
        id: String(row.id), invitationId: String(row.invitation_id), name: String(row.name), phone: String(row.phone ?? ''),
        email: row.email == null ? undefined : String(row.email), code, personalToken: code,
        rsvpStatus: row.rsvp_status, partySize: row.party_size == null ? undefined : Number(row.party_size),
        rsvpMessage: row.rsvp_message == null ? undefined : String(row.rsvp_message),
        maxPartySize: row.max_party_size == null ? undefined : Number(row.max_party_size),
        openedAt: row.opened_at == null ? undefined : String(row.opened_at),
        respondedAt: row.responded_at == null ? undefined : String(row.responded_at),
        revoked: Number(row.revoked) === 1,
    };
}
const count = async (sql, params = [], connection) => Number((await queryOne(sql, params, connection))?.count ?? 0);

/**
 * Keeps an anonymous copy of the payments matched by `where` (no name, contact details, note or slip),
 * so deleting customer data never loses the business record of what was paid.
 */
async function archivePayments(connection, where, params) {
    const result = await query(`INSERT IGNORE INTO payment_archive
        (reference, package_code, amount, currency, status, paid_at, reviewed_at, archived_at)
       SELECT id, package_code, amount, currency, status, created_at, reviewed_at, UTC_TIMESTAMP()
       FROM payments WHERE ${where}`, params, connection);
    return result.affectedRows;
}

/** Deletes invitations and everything that belongs to them. The ids must already be known to exist. */
async function deleteInvitationRows(connection, invitationIds) {
    if (!invitationIds.length)
        return 0;
    await archivePayments(connection, 'invitation_id IN (?)', [invitationIds]);
    await query('DELETE FROM payments WHERE invitation_id IN (?)', [invitationIds], connection);
    await query('DELETE FROM guests WHERE invitation_id IN (?)', [invitationIds], connection);
    const result = await query('DELETE FROM invitations WHERE id IN (?)', [invitationIds], connection);
    return result.affectedRows;
}

export class AdminAccountError extends Error {
}

export const dbAdapter = {
    async listAdminUsers(includeDemo = false) { return query(`SELECT ${USER_COLUMNS} FROM users ${includeDemo ? '' : 'WHERE is_demo=0'} ORDER BY created_at DESC`); },
    async getAdminUser(id) { return queryOne(`SELECT ${USER_COLUMNS},password_is_temp FROM users WHERE id = ?`, [id]); },
    async findUserByEmail(email) { return queryOne('SELECT * FROM users WHERE LOWER(email)=? LIMIT 1', [String(email ?? '').toLowerCase()]); },
    async findUserCredential(id) { return queryOne('SELECT * FROM users WHERE id=?', [id]); },
    async findUserByPhone(phone) { return queryOne(`SELECT ${USER_COLUMNS} FROM users WHERE phone=? LIMIT 1`, [phone]); },
    async createUser(input) {
        const timestamp = now();
        await execute("INSERT INTO users (id,name,email,phone,provider,role,plan,status,created_at,last_login_at,admin_notes,password_hash,is_demo) VALUES (?,?,?,?,?,?,'free','active',?,?,'',?,0)", [input.id, input.name, input.email ?? '', input.phone ?? '', input.provider, input.role === 'admin' ? 'admin' : 'user', timestamp, timestamp, input.passwordHash ?? null]);
        return this.getAdminUser(input.id);
    },
    /** A customer an admin created. They sign in with a temporary password until they change it. */
    async createManagedCustomer(input) {
        await execute("INSERT INTO users (id,name,email,phone,provider,role,plan,status,created_at,last_login_at,admin_notes,password_hash,is_demo,password_is_temp) VALUES (?,?,?,?,'email','user','free','active',?,NULL,'',?,0,1)", [input.id, input.name, input.email, input.phone, now(), input.passwordHash]);
        return this.getAdminUser(input.id);
    },
    async clearTempPassword(id) { await execute('UPDATE users SET password_is_temp=0 WHERE id=?', [id]); },
    /**
     * Removes a customer (matched by id, or by email when given) and everything they own, and blanks audit
     * details that could hold their personal data. Payments are archived anonymously first.
     */
    async deleteCustomerData(id, email = '') {
        return transaction(async (connection) => {
            const users = await query("SELECT id, role, phone FROM users WHERE id = ? OR (? <> '' AND LOWER(email) = ?) FOR UPDATE", [id, email, email], connection);
            if (users.some((user) => user.role === 'admin'))
                throw new AdminAccountError('Admin accounts cannot be deleted here.');
            if (!users.length)
                return { invitations: 0, guests: 0, archivedPayments: 0 };
            const ids = users.map((user) => String(user.id));
            const invitations = (await query('SELECT id FROM invitations WHERE owner_id IN (?)', [ids], connection)).map((row) => String(row.id));
            const guests = invitations.length ? (await query('SELECT id FROM guests WHERE invitation_id IN (?)', [invitations], connection)).map((row) => String(row.id)) : [];
            await query("UPDATE audit_log SET details='{}' WHERE target_type='user' AND target_id IN (?)", [ids], connection);
            if (invitations.length)
                await query("UPDATE audit_log SET details='{}' WHERE target_type='invitation' AND target_id IN (?)", [invitations], connection);
            if (guests.length)
                await query("UPDATE audit_log SET details='{}' WHERE target_type='guest' AND target_id IN (?)", [guests], connection);
            const archivedPayments = await archivePayments(connection, 'user_id IN (?) OR invitation_id IN (SELECT id FROM invitations WHERE owner_id IN (?))', [ids, ids]);
            await query('DELETE FROM payments WHERE user_id IN (?)', [ids], connection);
            await deleteInvitationRows(connection, invitations);
            await query('DELETE FROM invitation_music WHERE owner_id IN (?)', [ids], connection);
            const phones = users.map((user) => String(user.phone ?? '')).filter(Boolean);
            if (phones.length)
                await query('DELETE FROM phone_otp_issues WHERE phone IN (?)', [phones], connection);
            await query('DELETE FROM users WHERE id IN (?)', [ids], connection);
            return { invitations: invitations.length, guests: guests.length, archivedPayments };
        });
    },
    async touchLogin(id) { await execute('UPDATE users SET last_login_at=? WHERE id=?', [now(), id]); },
    async updateProfile(id, name, phone) { await execute('UPDATE users SET name=?,phone=? WHERE id=?', [name, phone, id]); return this.getAdminUser(id); },
    async setRole(id, role) { await execute("UPDATE users SET role=?,status='active' WHERE id=?", [role, id]); return this.getAdminUser(id); },
    async setPasswordHash(id, hash) { await execute('UPDATE users SET password_hash=? WHERE id=?', [hash, id]); },
    async issuePhoneOtp(phone) { await execute('INSERT INTO phone_otp_issues (phone,issued_at) VALUES (?,?) ON DUPLICATE KEY UPDATE issued_at=VALUES(issued_at)', [phone, now()]); },
    async consumePhoneOtp(phone) {
        const row = await queryOne('SELECT issued_at FROM phone_otp_issues WHERE phone=?', [phone]);
        await execute('DELETE FROM phone_otp_issues WHERE phone=?', [phone]);
        return !!row && Date.now() - Date.parse(String(row.issued_at)) <= 5 * 60000;
    },
    async updateAdminUser(id, patch) {
        const user = await this.getAdminUser(id);
        if (!user)
            return null;
        const next = { ...user, ...patch };
        await execute('UPDATE users SET name=?,email=?,phone=?,role=?,plan=?,plan_until=?,status=?,admin_notes=? WHERE id=?', [next.name, next.email, next.phone, next.role, next.plan, next.plan_until, next.status, next.admin_notes, id]);
        return this.getAdminUser(id);
    },
    async countAdmins() { return count("SELECT COUNT(*) AS count FROM users WHERE role='admin' AND status='active'"); },
    async addAudit(entry) { await execute('INSERT INTO audit_log (id,admin_id,action,target_type,target_id,details,created_at) VALUES (?,?,?,?,?,?,?)', [entry.id, entry.admin_id, entry.action, entry.target_type, entry.target_id, entry.details, entry.created_at]); },
    async listAudit() { return query('SELECT * FROM audit_log ORDER BY created_at DESC LIMIT 200'); },
    async listAllInvitations(includeDemo = false) { return (await query(`SELECT * FROM invitations ${includeDemo ? '' : 'WHERE is_demo=0'} ORDER BY created_at DESC`)).map(asInvitation).filter(Boolean); },
    async deleteDemoData() {
        return transaction(async (connection) => {
            const users = await count('SELECT COUNT(*) AS count FROM users WHERE is_demo=1', [], connection);
            const invitationIds = (await query('SELECT id FROM invitations WHERE is_demo=1', [], connection)).map((row) => String(row.id));
            await deleteInvitationRows(connection, invitationIds);
            await query('DELETE FROM users WHERE is_demo=1', [], connection);
            return { users, invitations: invitationIds.length };
        });
    },
    async getSecret(name) { const row = await queryOne('SELECT value FROM app_secrets WHERE name=?', [name]); return typeof row?.value === 'string' ? row.value : null; },
    async setSecret(name, value) { await execute('INSERT INTO app_secrets (name,value) VALUES (?,?) ON DUPLICATE KEY UPDATE value=VALUES(value)', [name, value]); },
    async listTemplateSettings() { return (await query('SELECT id,enabled,tier FROM template_settings')).map((r) => ({ id: String(r.id), enabled: Number(r.enabled) === 1, tier: r.tier === 'pro' ? 'pro' : 'free' })); },
    async setTemplateSetting(id, enabled, tier) { await execute('INSERT INTO template_settings (id,enabled,tier) VALUES (?,?,?) ON DUPLICATE KEY UPDATE enabled=VALUES(enabled),tier=VALUES(tier)', [id, enabled ? 1 : 0, tier]); },
    async listCustomTemplates() { return (await query('SELECT id,name,category,description,colors,created_at,updated_at FROM custom_templates ORDER BY created_at DESC')).map(asCustomTemplate); },
    async getCustomTemplate(id) {
        const row = await queryOne('SELECT * FROM custom_templates WHERE id=?', [id]);
        return row ? { ...asCustomTemplate(row), html: String(row.html) } : null;
    },
    async saveMusic({ ownerId, name, contentType, data }) {
        const id = nanoid(21).replace(/[^A-Za-z0-9]/g, 'x');
        await execute('INSERT INTO invitation_music (id,owner_id,name,content_type,size,data,created_at) VALUES (?,?,?,?,?,?,?)', [id, ownerId, name, contentType, data.length, Buffer.from(data.buffer, data.byteOffset, data.byteLength), now()]);
        return { id, name, contentType, size: data.length };
    },
    async getMusic(id) {
        const row = await queryOne('SELECT id,name,content_type,size,data FROM invitation_music WHERE id=?', [id]);
        return row ? { id: String(row.id), name: String(row.name), contentType: String(row.content_type), size: Number(row.size), data: row.data } : null;
    },
    async getCustomTemplateAsset(id, path) {
        const row = await queryOne('SELECT content_type,data FROM custom_template_assets WHERE template_id=? AND path=?', [id, path]);
        return row ? { contentType: String(row.content_type), data: row.data } : null;
    },
    /** Creates or replaces a design. Its files are swapped together, so guests never see a half-updated design. */
    async saveCustomTemplate({ id, name, category, description, colors, html, assets }) {
        await transaction(async (connection) => {
            const timestamp = now();
            await query('INSERT INTO custom_templates (id,name,category,description,colors,html,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE name=VALUES(name),category=VALUES(category),description=VALUES(description),colors=VALUES(colors),html=VALUES(html),updated_at=VALUES(updated_at)', [id, name, category, description, JSON.stringify(colors), html, timestamp, timestamp], connection);
            await query('DELETE FROM custom_template_assets WHERE template_id=?', [id], connection);
            for (const asset of assets)
                await query('INSERT INTO custom_template_assets (template_id,path,content_type,data) VALUES (?,?,?,?)', [id, asset.path, asset.contentType, Buffer.from(asset.data.buffer, asset.data.byteOffset, asset.data.byteLength)], connection);
        });
        return this.getCustomTemplate(id);
    },
    async deleteCustomTemplate(id) {
        return transaction(async (connection) => {
            await query('DELETE FROM template_settings WHERE id=?', [id], connection);
            await query('DELETE FROM custom_template_assets WHERE template_id=?', [id], connection);
            return (await query('DELETE FROM custom_templates WHERE id=?', [id], connection)).affectedRows > 0;
        });
    },
    async countInvitationsUsingTemplate(id) { return count('SELECT COUNT(*) AS count FROM invitations WHERE template_id=?', [id]); },
    async resetMockData() {
        // The old SQLite seed function no longer exists, so there is nothing to reset to.
        throw new Error('Mock data reset is not available.');
    },
    async listInvitations(userId) {
        return (await query('SELECT * FROM invitations WHERE owner_id = ? ORDER BY created_at DESC', [userId])).map(asInvitation).filter(Boolean);
    },
    async getInvitation(id) {
        if (typeof id !== 'string' || !id)
            return null;
        return asInvitation(await queryOne('SELECT * FROM invitations WHERE id = ?', [id]));
    },
    async deleteInvitation(id) {
        return transaction(async (connection) => {
            const exists = await queryOne('SELECT id FROM invitations WHERE id = ? FOR UPDATE', [id], connection);
            return exists ? (await deleteInvitationRows(connection, [id])) > 0 : false;
        });
    },
    async getInvitationBySlug(slug) {
        return asInvitation(await queryOne('SELECT * FROM invitations WHERE slug = ?', [slug]));
    },
    async insertInvitation(input) {
        const id = `inv-${nanoid(10)}`;
        const createdAt = now();
        await execute("INSERT INTO invitations (id, owner_id, template_id, data, type, slug, created_at, status, updated_at) VALUES (?, ?, ?, ?, ?, NULL, ?, 'draft', ?)", [id, input.userId, input.templateId, JSON.stringify({ title: input.title, customData: input.customData }), input.type, createdAt, createdAt]);
        return this.getInvitation(id);
    },
    async setInvitationSlug(id, slug) {
        await execute('UPDATE invitations SET slug = ? WHERE id = ?', [slug, id]);
    },
    async updateInvitation(id, patch) {
        const existing = await this.getInvitation(id);
        if (!existing)
            return null;
        const next = { ...existing, ...patch };
        await execute('UPDATE invitations SET owner_id = ?, template_id = ?, data = ?, type = ?, slug = ?, status = ?, suspended_reason = ?, last_edited_by_admin = ?, updated_at = ? WHERE id = ?', [next.userId, next.templateId, JSON.stringify({ title: next.title, customData: next.customData }), next.type, next.slug || null, next.status, next.suspendedReason ?? null, next.lastEditedByAdmin ? 1 : 0, now(), id]);
        return this.getInvitation(id);
    },
    async getGuests(invitationId) {
        return (await query('SELECT * FROM guests WHERE invitation_id = ? ORDER BY name', [invitationId])).map(asGuest).filter(Boolean);
    },
    /** Guests of many invitations in one query, grouped by invitation id. */
    async getGuestsByInvitation(invitationIds) {
        const grouped = new Map(invitationIds.map((id) => [id, []]));
        if (!invitationIds.length)
            return grouped;
        for (const row of await query('SELECT * FROM guests WHERE invitation_id IN (?) ORDER BY name', [invitationIds]))
            grouped.get(String(row.invitation_id))?.push(asGuest(row));
        return grouped;
    },
    async getGuest(id) {
        return asGuest(await queryOne('SELECT * FROM guests WHERE id = ?', [id]));
    },
    async getGuestByCode(code) {
        return asGuest(await queryOne('SELECT * FROM guests WHERE code = ? AND revoked = 0', [code]));
    },
    async insertGuest(invitationId, input) {
        const id = `guest-${nanoid(10)}`;
        await execute('INSERT INTO guests (id, invitation_id, name, phone, email, code, max_party_size) VALUES (?, ?, ?, ?, ?, NULL, ?)', [id, invitationId, input.name.trim(), input.phone ?? '', input.email?.trim() || null, input.maxPartySize ?? null]);
        return this.getGuest(id);
    },
    /** Adds many guests in one query. makeCode() supplies each guest's link code; a clash with an existing code throws ER_DUP_ENTRY. */
    async insertGuestsWithCodes(invitationId, inputs, makeCode) {
        const rows = inputs.map((input) => [`guest-${nanoid(10)}`, invitationId, input.name.trim(), input.phone ?? '', input.email?.trim() || null, makeCode(), input.maxPartySize ?? null]);
        await execute('INSERT INTO guests (id, invitation_id, name, phone, email, code, max_party_size) VALUES ?', [rows]);
        const ids = rows.map((row) => row[0]);
        const byId = new Map((await query('SELECT * FROM guests WHERE id IN (?)', [ids])).map((row) => [String(row.id), asGuest(row)]));
        return ids.map((id) => byId.get(id));
    },
    async setGuestCode(id, code) {
        await execute('UPDATE guests SET code = ? WHERE id = ?', [code, id]);
    },
    async updateGuest(id, patch) {
        const current = await this.getGuest(id);
        if (!current)
            return null;
        const next = { ...current, ...patch };
        await execute('UPDATE guests SET name = ?, phone = ?, email = ?, rsvp_status = ?, party_size = ?, rsvp_message = ?, opened_at = ?, responded_at = ?, revoked = ?, max_party_size = ? WHERE id = ?', [next.name, next.phone, next.email ?? null, next.rsvpStatus, next.partySize ?? null, next.rsvpMessage ?? null, next.openedAt ?? null, next.respondedAt ?? null, next.revoked ? 1 : 0, next.maxPartySize ?? null, id]);
        return this.getGuest(id);
    },
    async deleteGuest(id) {
        return (await execute('DELETE FROM guests WHERE id = ?', [id])) > 0;
    },
    async markGuestOpened(id) {
        const guest = await this.getGuest(id);
        if (!guest)
            return null;
        if (!guest.openedAt)
            await execute('UPDATE guests SET opened_at = ? WHERE id = ? AND opened_at IS NULL', [now(), id]);
        return this.getGuest(id);
    },
};
