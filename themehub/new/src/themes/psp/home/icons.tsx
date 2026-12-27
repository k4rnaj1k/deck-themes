// The drawn icon of a row or a column.
import { CSSProperties } from "react";
import { useAssets } from "../../../assets";
import { Icon, IconName } from "../../../common";
import { useSettings } from "../../../settings";
import { pspFallbackIcon } from "../../pspFallbackIcons";
import { PS3_ICONS } from "../../xmbOriginalIcons";
import { useArtBox } from "../artBox";

/** `px`: how large one pixel of the console's own icon is drawn (each icon then keeps its own size, as on the console). */
export function PspIcon({name,size,category=false,px}:{name:string;size:number;category?:boolean;px?:number}) {
  const fallbackStyle=useSettings().pspFallbackIconStyle??"classic";
  const original=useAssets("xmb-psp-native");
  const alias:Record<string,string>={settings:"gear",globe:"network",psn:"network",trophies:"trophy",games:"game",images:"photo",mail:"chat"};
  const native=category&&name==="gear"&&original.settings?original.settings // the category is the toolbox; "gear" is a row's icon
    :(name==="globe"||name==="network")?original.browser??original[name]:original[name]??original[alias[name]];
  const art=useArtBox(native);
  const style:CSSProperties={width:size,height:size,display:"block",objectFit:"contain",filter:!["psn","store"].includes(name)?"brightness(0) invert(1) drop-shadow(0 2px 1px #0003)":"grayscale(1) drop-shadow(0 2px 1px #0007)"};
  if(native&&art&&px)return <span style={{width:size,height:size,display:"block",position:"relative"}}><img className="dht-xmb-icon" data-icon-source="gitflic-native" data-native-role={name} src={art.smooth??native} style={{position:"absolute",left:size/2-art.cx*px,top:size/2-art.cy*px,width:art.w*px,height:art.h*px,maxWidth:"none",filter:"drop-shadow(0 2px 1px #0003)"}}/></span>;
  if(native)return <img className="dht-xmb-icon" data-icon-source="gitflic-native" data-native-role={name} src={art?.smooth??native} style={{...style,filter:"drop-shadow(0 2px 1px #0003)"}}/>;
  if(fallbackStyle!=="legacy")return <img className="dht-xmb-icon" data-icon-source="independent-fallback" data-fallback-style={fallbackStyle} src={pspFallbackIcon(category&&name==="gear"?"settings":name,fallbackStyle,!!original.game)} style={{...style,filter:"drop-shadow(0 2px 1px #0004)"}}/>;
  if(name==="music") return <svg viewBox="0 0 64 64" style={style} aria-hidden="true"><defs><linearGradient id="pspNote" x2="0" y2="1"><stop stopColor="#fff"/><stop offset="1" stopColor="#bfc0c1"/></linearGradient></defs><path d="M28 5 L52 10 V45 C52 57 32 62 32 51 C32 45 40 41 47 42 V17 L33 13 V48 C33 60 12 65 12 54 C12 47 21 43 28 45 Z" fill="url(#pspNote)" stroke="#efefef" strokeWidth="1"/></svg>;
  if((name==="globe"||name==="network")) return <svg data-icon-source="authored-fallback" viewBox="0 0 64 64" style={style} aria-hidden="true"><g fill="none" stroke="#eee" strokeWidth="3"><circle cx="32" cy="32" r="25"/><ellipse cx="32" cy="32" rx="11" ry="25"/><path d="M7 32h50M12 18h40M12 46h40"/></g></svg>;
  const recreated=PS3_ICONS[name];
  return recreated?<img className="dht-xmb-icon" data-icon-source="recreated-fallback" src={recreated} style={style}/>:<Icon name={name as IconName} size={size} color="#fff"/>;
}
