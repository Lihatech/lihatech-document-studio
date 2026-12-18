import type { Letter, CompanySettings } from '../../types';
import { getLetterOfIntentBlocks, getLetterOfIntentPages, INTENT_FOOTER } from '../../utils/letterOfIntent';
import logo from '../../assets/letter-of-intent/logo.png';
import watermark from '../../assets/letter-of-intent/watermark.png';
import signature from '../../assets/letter-of-intent/signature.png';
import stamp from '../../assets/letter-of-intent/stamp.png';
import './letterOfIntent.css';

export default function LetterOfIntentPreview({letter,settings}:{letter:Letter;settings:CompanySettings}) {
  const pages=getLetterOfIntentBlocks(letter),header=getLetterOfIntentPages(letter)[0];
  return <div className="loi-pages">{pages.map((blocks,pageIndex)=><section key={pageIndex} className="loi-page" aria-label={`Letter of Intent page ${pageIndex+1}`}>
    <img src={watermark} alt="" className="loi-watermark"/>
    <div className="loi-content">
      {pageIndex===0 && <header className="loi-header"><img src={logo} alt="TechLiha"/><div><strong>{header[0]}</strong><p>{header[1]}</p></div></header>}
      {blocks.map((block,index)=>block.kind==='table' ? <table key={index} className="loi-table"><tbody>{block.rows.map((row,rowIndex)=><tr key={rowIndex}>{row.map((cell,column)=>rowIndex===0?<th key={column}>{cell}</th>:<td key={column}>{cell}</td>)}</tr>)}</tbody></table> : <div key={index}>
        <p className={`loi-${block.style}${block.marker?' loi-list':''}`}>{block.marker && <span className="loi-marker">{block.marker}</span>}<span>{block.text}</span></p>
        {block.style==='signatory' && <div className="loi-signature-area">{letter.includeSignature!==false && <img src={settings.signatureUrl || signature} alt="Director Signature" className="loi-signature"/>}{letter.includeStamp!==false && <img src={settings.stampUrl || stamp} alt="Authorized Stamp" className="loi-stamp"/>}</div>}
      </div>)}
    </div>
    <footer className="loi-footer"><p>{INTENT_FOOTER[0]}</p><div><span>Page {pageIndex+1} of {pages.length}</span><span>{INTENT_FOOTER[1]}</span></div></footer>
  </section>)}</div>;
}
