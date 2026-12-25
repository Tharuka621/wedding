// The design is in the page's first response, so it can start talking before this page's scripts have loaded.
// This small inline script keeps its messages for CustomTemplateFrame, and answers with the screen height at once.
const SCRIPT = `(function(){var b=window.__frameMessages={list:[],stop:function(){removeEventListener('message',on)}};
function on(e){if(!e.data||typeof e.data.type!=='string'||e.data.type.indexOf('invitation-')!==0)return;b.list.push({source:e.source,data:e.data});
if(e.data.type==='invitation-frame-height'&&e.source)e.source.postMessage({type:'invitation-viewport',height:innerHeight},'*');}
addEventListener('message',on);})();`;

export function FrameMessageBuffer() {
  return <script dangerouslySetInnerHTML={{ __html: SCRIPT }}/>;
}
