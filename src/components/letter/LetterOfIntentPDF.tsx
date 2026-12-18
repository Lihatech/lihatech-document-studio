import React from 'react';
import { Document, Page, Text, View, Image, StyleSheet } from '@react-pdf/renderer';
import type { Letter, CompanySettings } from '../../types';
import { getLetterOfIntentBlocks, getLetterOfIntentPages, INTENT_FOOTER } from '../../utils/letterOfIntent';
import logo from '../../assets/letter-of-intent/logo.png';
import watermark from '../../assets/letter-of-intent/watermark.png';
import signature from '../../assets/letter-of-intent/signature.png';
import stamp from '../../assets/letter-of-intent/stamp.png';

const styles = StyleSheet.create({
  page:{fontFamily:'Times-Roman',fontSize:11.5,lineHeight:1.15,paddingTop:30,paddingHorizontal:42.5,paddingBottom:55,color:'#000'},
  header:{height:62,marginBottom:9,flexDirection:'row',justifyContent:'space-between',alignItems:'flex-start'},
  logo:{width:171,height:57,objectFit:'contain'}, headerName:{fontFamily:'Times-Bold',fontSize:10},contact:{fontSize:8.5,marginTop:5,color:'#334155'},
  watermark:{position:'absolute',width:320,height:320,top:230,left:137},
  body:{marginBottom:7},title:{fontFamily:'Times-Bold',fontSize:14,textAlign:'center',marginBottom:5},
  subtitle:{textAlign:'center',marginBottom:8},meta:{marginBottom:8},recipient:{marginBottom:8,fontFamily:'Times-Bold'},
  subject:{fontFamily:'Times-Bold',marginBottom:10},heading:{fontFamily:'Times-Bold',fontSize:10.5,marginTop:5,marginBottom:7},
  signatory:{fontFamily:'Times-Bold',marginBottom:3},
  list:{flexDirection:'row',marginLeft:18,marginBottom:7},marker:{width:18},listText:{flex:1},
  table:{borderTopWidth:.5,borderLeftWidth:.5,borderColor:'#aaa',marginBottom:8},row:{flexDirection:'row'},
  cell:{borderBottomWidth:.5,borderRightWidth:.5,borderColor:'#aaa',paddingVertical:4,paddingHorizontal:6},
  signatureArea:{height:52,position:'relative',marginBottom:4},signature:{position:'absolute',width:120,height:44,left:0,top:0,objectFit:'contain'},stamp:{position:'absolute',width:65,height:65,left:105,top:-10,objectFit:'contain'},
  footer:{position:'absolute',bottom:24,left:42.5,right:42.5,borderTopWidth:.7,borderColor:'#cbd5e1',paddingTop:5,fontSize:7,color:'#475569'},footerBottom:{flexDirection:'row',justifyContent:'space-between',marginTop:3},
});

export default function LetterOfIntentPDF({letter,settings}:{letter:Letter;settings:CompanySettings}) {
  const pages=getLetterOfIntentBlocks(letter),header=getLetterOfIntentPages(letter)[0];
  return <Document>{pages.map((blocks,pageIndex)=><Page key={pageIndex} size="A4" style={styles.page}>
    <Image src={watermark} style={styles.watermark} fixed/>
    {pageIndex===0 && <View style={styles.header}><Image src={logo} style={styles.logo}/><View><Text style={styles.headerName}>{header[0]}</Text><Text style={styles.contact}>{header[1]}</Text></View></View>}
    {blocks.map((block,index)=>block.kind==='table' ? <View key={index} style={styles.table}>{block.rows.map((row,rowIndex)=><View key={rowIndex} style={[styles.row,rowIndex===0?{backgroundColor:'#eef2f6',fontFamily:'Times-Bold'}:{}]} wrap={false}>{row.map((cell,column)=><Text key={column} style={[styles.cell,{width:column===0?'31%':'69%'}]}>{cell}</Text>)}</View>)}</View> : <View key={index} wrap={false}>
      {block.marker ? <View style={styles.list}><Text style={styles.marker}>{block.marker}</Text><Text hyphenationCallback={word=>[word]} style={styles.listText}>{block.text}</Text></View> : <Text hyphenationCallback={word=>[word]} style={[styles.body,styles[block.style]]}>{block.text}</Text>}
      {block.style==='signatory' && <View style={styles.signatureArea}>
        {letter.includeSignature!==false && <Image src={settings.signatureUrl || signature} style={styles.signature}/>}
        {letter.includeStamp!==false && <Image src={settings.stampUrl || stamp} style={styles.stamp}/>}
      </View>}
    </View>)}
    <View style={styles.footer} fixed><Text>{INTENT_FOOTER[0]}</Text><View style={styles.footerBottom}><Text>Page {pageIndex+1} of {pages.length}</Text><Text>{INTENT_FOOTER[1]}</Text></View></View>
  </Page>)}</Document>;
}
