'use client';
import { useEffect, useId, useState } from 'react';
import styles from './wedding-classic.module.css';

const assets = '/images/templates/wedding-classic';
const photos = '/images/templates/wedding-ivory';

function Divider() {
    return <img src={`${assets}/pink_heart_divider.webp`} alt="" className={styles.divider}/>;
}

function Countdown({ eventTime }) {
    const [remaining, setRemaining] = useState(null);
    useEffect(() => {
        if (!Number.isFinite(eventTime))
            return;
        const update = () => setRemaining(Math.max(0, Math.floor((eventTime - Date.now()) / 1000)));
        update();
        const timer = window.setInterval(update, 1000);
        return () => window.clearInterval(timer);
    }, [eventTime]);
    const values = remaining === null ? ['—', '—', '—', '—'] : [Math.floor(remaining / 86400), Math.floor(remaining / 3600) % 24, Math.floor(remaining / 60) % 60, remaining % 60];
    return <div className={styles.countdown}>{values.map((value, index) => <div className={styles.countBox} key={index}><i aria-hidden="true">♥</i><b>{value}</b><span>{['Days', 'Hours', 'Minutes', 'Seconds'][index]}</span></div>)}</div>;
}

function dateLabel(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value))
        return value;
    return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${value}T12:00:00`));
}

export default function WeddingClassic(data) {
    const id = useId().replace(/:/g, '');
    const isThumbnail = (data.displayMode || 'thumbnail') === 'thumbnail';
    const eventTime = /^\d{4}-\d{2}-\d{2}$/.test(data.date) && /^\d{2}:\d{2}$/.test(data.time) ? new Date(`${data.date}T${data.time}:00+05:30`).getTime() : NaN;
    const date = dateLabel(data.date);
    const photo = data.photo || `${photos}/couple-hero.webp`;
    const storyPhoto = `${photos}/story.webp`;
    const directions = data.mapLink || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(data.venue)}`;
    return <div className={styles.root} data-display-mode={data.displayMode || 'thumbnail'}>
      {!isThumbnail && <header className={styles.header}><span className={styles.monogram}>{data.hostNames.split(/\s*(?:&|\band\b)\s*/i).map((name) => name.trim()[0]).filter(Boolean).join(' & ')}</span><nav><a href={`#${id}-hero`}>Home</a><a href={`#${id}-story`}>Our Story</a><a href={`#${id}-gallery`}>Gallery</a><a href={`#${id}-events`}>Event</a><a href={`#${id}-rsvp`}>RSVP</a></nav></header>}
      <main>
        <section id={`${id}-hero`} className={styles.hero}>
          <img src={`${assets}/floral_corner_left.webp`} alt="" className={`${styles.corner} ${styles.topLeft}`}/><img src={`${assets}/floral_corner_right.webp`} alt="" className={`${styles.corner} ${styles.topRight}`}/>
          <div className={styles.heroCopy}><p className={styles.eyebrow}>The wedding of</p><h1>{data.hostNames}</h1><Divider/><p className={styles.invite}>Joyfully invite you to celebrate our marriage</p><h2>{data.eventTitle}</h2><p className={styles.date}>{date}</p><p className={styles.venue}>{data.venue}</p></div>
          <div className={styles.heroPhoto}><img src={photo} alt={data.hostNames}/></div>
        </section>
        <section className={styles.countdownSection}><img src={`${assets}/pink_flower_spray.webp`} alt="" className={`${styles.flower} ${styles.flowerLeft}`}/><img src={`${assets}/pink_flower_spray.webp`} alt="" className={`${styles.flower} ${styles.flowerRight}`}/><div className={styles.countdownHeading}><p className={styles.eyebrow}>We are getting</p><span className={styles.headingRule}><i>♥</i></span><h2>Married</h2><p className={styles.until}>Until our beautiful day</p></div><Countdown eventTime={eventTime}/></section>
        <section id={`${id}-story`} className={styles.section}><Divider/><h2>Our Story</h2><div className={styles.story}><img src={storyPhoto} alt="Our story"/><div><h3>A lifetime of little moments</h3><p>{data.message || 'Together with our families, we joyfully invite you to celebrate our marriage. It would mean so much to share this new chapter with you.'}</p><Divider/><small>{data.hostNames}</small></div></div></section>
        <section id={`${id}-events`} className={`${styles.section} ${styles.events}`}><Divider/><h2>The Celebration</h2><div className={styles.eventGrid}><article><span>♧</span><h3>{data.eventTitle}</h3><p>{date}</p><p>{data.venue}</p><p>Join us as we begin our forever.</p></article><article><span>♡</span><h3>Celebrate with us</h3><p>With our family and friends</p><p>For an evening of love, laughter and memories.</p></article></div></section>
        <section id={`${id}-gallery`} className={styles.section}><Divider/><h2>Photo Gallery</h2><div className={styles.gallery}><img src={storyPhoto} alt="Gallery moment"/><img src={photo} alt="Gallery moment"/><img src={storyPhoto} alt="Gallery moment"/><img src={photo} alt="Gallery moment"/></div></section>
        <section className={`${styles.section} ${styles.venueSection}`}><Divider/><h2>The Venue</h2><div className={styles.venueGrid}><article><span>⌖</span><h3>{data.venue}</h3><p>{date}<br/>{data.time}</p></article>{isThumbnail ? <div><img src={storyPhoto} alt="Wedding venue"/></div> : <a href={directions} target="_blank" rel="noreferrer"><img src={storyPhoto} alt="Wedding venue"/></a>}</div></section>
        <section id={`${id}-rsvp`} className={`${styles.section} ${styles.rsvp}`}><Divider/><h2>Will You Join Us?</h2><p>We would love to celebrate with you.</p><div className={styles.rsvpPanel}>{data.rsvpContent || <p>Your guests can send their reply here when you share the invitation.</p>}</div></section>
        <footer className={styles.footer}><img src={`${assets}/gold_floral_footer_frame.webp`} alt=""/><p>Save the date</p><strong>{data.date.replaceAll('-', ' · ')}</strong><span>{data.hostNames}</span></footer>
      </main>
    </div>;
}
