"use strict";
const messages = {
  en: {calculation:"Ratio calculation",cooking:"Cooking instructions",step:"Step",eyebrow:"A recipe shared with you",heading:"Shared recipe",loading:"Opening your recipe…",intro:"The shared amounts are ready to use. Open My Scales to adjust and save this recipe.",ingredient:"Item",amount:"Amount",clip:"Preview in App Clip",clipHint:"On iPhone or iPad, use the App Clip to calculate without installing the full app.",open:"Open in My Scales",installTitle:"Keep your recipes together",installNote:"If you install directly from the App Store, including on Mac, return to this same link after installation and choose “Open in My Scales” to add the recipe.",store:"Get My Scales on the App Store",copy:"Copy this recipe link",copied:"Link copied. Keep it to reopen after installation.",copyFailed:"Could not copy. Copy the address from your browser instead.",privacy:"Your recipe is read on this device. This page does not upload it or use analytics.",support:"Support",privacyLink:"Privacy",invalid:"This recipe link is missing, incomplete, or unsupported. Ask the sender to share it again.",units:{piece:"pcs",cup:"cups",tablespoon:"tbsp",teaspoon:"tsp"}},
  ko: {calculation:"비율 계산값",cooking:"요리 순서",step:"단계",eyebrow:"함께 나누는 레시피",heading:"공유받은 레시피",loading:"레시피를 여는 중…",intro:"공유받은 양을 확인하세요. 비율 계산기에서 양을 조절하고 내 레시피로 저장할 수 있어요.",ingredient:"항목",amount:"양",clip:"App Clip에서 미리 보기",clipHint:"iPhone이나 iPad에서는 전체 앱을 설치하지 않고 App Clip으로 바로 계산할 수 있어요.",open:"앱에서 열기",installTitle:"내 레시피로 간직하세요",installNote:"Mac을 포함해 App Store에서 바로 설치했다면, 설치 후 이 링크로 돌아와 ‘앱에서 열기’를 눌러 레시피를 추가하세요.",store:"App Store에서 비율 계산기 받기",copy:"이 레시피 링크 복사",copied:"링크를 복사했어요. 설치 후 다시 열 수 있도록 보관하세요.",copyFailed:"복사하지 못했어요. 브라우저의 주소를 직접 복사해 주세요.",privacy:"레시피는 이 기기에서만 읽어요. 이 페이지는 레시피를 업로드하거나 방문 기록을 수집하지 않아요.",support:"고객지원",privacyLink:"개인정보처리방침",invalid:"레시피 링크가 없거나, 불완전하거나, 지원하지 않는 형식이에요. 보낸 분에게 다시 공유해 달라고 요청해 주세요.",units:{piece:"개",cup:"컵",tablespoon:"큰술",teaspoon:"작은술"}}
};
const units = {
  milliliter:["volume",1,"mL"],liter:["volume",1000,"L"],
  milligram:["mass",0.001,"mg"],gram:["mass",1,"g"],kilogram:["mass",1000,"kg"],
  piece:["piece",1],cup:["cup",1],tablespoon:["tablespoon",1],teaspoon:["teaspoon",1],unitless:["unitless",1,""]
};
function unitInfo(raw) {
  if (typeof raw !== "string") return null;
  if (Object.hasOwn(units,raw)) return units[raw];
  if (!raw.startsWith("custom:")) return null;
  const label=raw.slice(7);
  if (!validName(label) || label!==label.trim() || label!==label.normalize("NFC") || new TextEncoder().encode(label).length>96) return null;
  const length=typeof Intl.Segmenter === "function" ? [...new Intl.Segmenter(undefined,{granularity:"grapheme"}).segment(label)].length : [...label].length;
  if (length>24) return null;
  return [raw,1,label];
}
function exactKeys(object, keys) {
  return object && !Array.isArray(object) && typeof object === "object" && Object.keys(object).sort().join(",") === keys.slice().sort().join(",");
}
function validName(value) {
  return typeof value === "string" && value.trim().length > 0 && new TextEncoder().encode(value).length <= 120 && !/[\p{Cc}\p{Cf}]/u.test(value);
}
function validateItems(items, minimum) {
  if(!Array.isArray(items) || items.length<minimum || items.length>40) throw Error("items");
  for(const item of items) {
    if(!exactKeys(item,["n","b","u","d"]) || !validName(item.n) || typeof item.b!=="number" || !Number.isFinite(item.b) || item.b<=0 || !unitInfo(item.u) || !unitInfo(item.d) || unitInfo(item.u)[0]!==unitInfo(item.d)[0]) throw Error("item");
  }
}
function quantity(value) {
  const first=value.i[0];
  const scale=value.a*(unitInfo(first.d)[1]/unitInfo(first.u)[1])/first.b;
  if (!Number.isFinite(scale) || (value.a>0 && scale===0)) throw Error("scale");
  return value.i.map((item,index)=>{
    const amount=scale*item.b*(unitInfo(item.u)[1]/unitInfo(item.d)[1]);
    if (!Number.isFinite(amount) || (value.a>0 && amount===0)) throw Error("amount");
    return index===0?value.a:amount;
  });
}
function decodeRecipe(token) {
  if (typeof token!=="string" || token.length>3900 || !/^[A-Za-z0-9_-]+$/.test(token) || token.length%4===1) throw Error("token");
  const binary=atob(token.replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-token.length%4)%4));
  const canonical=btoa(binary).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
  if(canonical!==token) throw Error("encoding");
  const value=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(Uint8Array.from(binary,c=>c.charCodeAt(0))));
  const keys=value?.v===1?["v","t","a","i"]:value?.v===2?["v","t","a","i","c"]:["v","t","a","i","c","r"];
  if(!exactKeys(value,keys) || ![1,2,3].includes(value.v) || !validName(value.t) || typeof value.a!=="number" || !Number.isFinite(value.a) || value.a<0) throw Error("recipe");
  validateItems(value.i,2);
  if(value.v===3) {
    validateItems(value.r,0);
    if(value.r.some(item=>item.u!==item.d)) throw Error("recipe unit");
  }
  if(value.v>=2) {
    const recipeItems=value.v===3?value.r:value.i;
    if(!Array.isArray(value.c) || value.c.length<1 || value.c.length>100) throw Error("instructions");
    let partCount=0,textBytes=0,hasContent=false;
    for(const step of value.c) {
      if(!Array.isArray(step) || step.length>200) throw Error("step");
      partCount+=step.length;
      for(const part of step) {
        if(typeof part==="string") {
          textBytes+=new TextEncoder().encode(part).length;
          hasContent=hasContent || part.trim().length>0;
        } else if(Number.isInteger(part) && part>=0 && part<recipeItems.length) {
          hasContent=true;
        } else { throw Error("ingredient reference"); }
      }
    }
    if(!hasContent || partCount>2000 || textBytes>65536) throw Error("instructions");
  }
  quantity(value);
  return value;
}
let language=(new URLSearchParams(location.search).get("lang") || navigator.language || "en").startsWith("ko")?"ko":"en";
let recipe=null, token=null;
function render() {
  const text=messages[language];
  document.documentElement.lang=language;
  document.title=(recipe?recipe.t:text.heading)+" · My Scales";
  document.querySelectorAll("[data-text]").forEach(element=>{element.textContent=text[element.dataset.text];});
  document.querySelectorAll("[data-lang]").forEach(button=>{button.setAttribute("aria-pressed",String(button.dataset.lang===language));});
  document.getElementById("support").href="../?lang="+language;
  document.getElementById("privacy").href="../privacy.html?lang="+language;
  document.getElementById("error").hidden=Boolean(recipe);
  document.getElementById("error").textContent=text.invalid;
  document.getElementById("recipe").hidden=!recipe;
  document.getElementById("copy").hidden=!recipe;
  document.getElementById("copy-status").textContent="";
  const body=document.getElementById("items");
  body.replaceChildren();
  const instructions=document.getElementById("instructions");
  instructions.replaceChildren();
  document.getElementById("cooking").hidden=!recipe?.c;
  if(!recipe) return;
  document.getElementById("title").textContent=recipe.t;
  const amounts=quantity(recipe);
  const formatter=new Intl.NumberFormat(language,{maximumSignificantDigits:9});
  function formattedAmount(amount,unit) {
    const formatted=Number(amount.toPrecision(9));
    const approximate=Math.abs(formatted-amount)>Math.abs(amount)*1e-13;
    return (approximate?"≈ ":"")+formatter.format(amount)+" "+(unitInfo(unit)[2]??text.units[unit]);
  }
  recipe.i.forEach((item,index)=>{
    const row=document.createElement("tr"),name=document.createElement("td"),amount=document.createElement("td");
    name.textContent=item.n;
    amount.textContent=formattedAmount(amounts[index],item.d);
    row.append(name,amount); body.append(row);
  });
  recipe.c?.forEach((step,index)=>{
    const entry=document.createElement("li"),heading=document.createElement("h3"),content=document.createElement("p");
    heading.textContent=language==="ko"?(index+1)+text.step:text.step+" "+(index+1);
    for(const part of step) {
      if(typeof part==="string") content.append(document.createTextNode(part));
      else {
        const ingredient=document.createElement("strong");
        const item=(recipe.v===3?recipe.r:recipe.i)[part];
        ingredient.textContent=item.n+" "+formattedAmount(item.b,item.u);
        content.append(ingredient);
      }
    }
    entry.append(heading,content); instructions.append(entry);
  });
  document.getElementById("clip").href="https://appclip.apple.com/id?p=kr.eunhwan.ratiocalc.Clip&r="+token;
  document.getElementById("open").href="ratiocalc://share?r="+token;
}
function readLink() {
  recipe=null; token=null;
  try {
    if(new TextEncoder().encode(location.href).length>4096) throw Error("length");
    const params=new URLSearchParams(location.hash.slice(1));
    if([...params.keys()].length!==1 || !params.has("r")) throw Error("parameters");
    token=params.get("r"); recipe=decodeRecipe(token);
  } catch { recipe=null; token=null; }
  render();
}
document.querySelectorAll("[data-lang]").forEach(button=>button.addEventListener("click",()=>{language=button.dataset.lang;render();}));
document.getElementById("copy").addEventListener("click",async()=>{
  try {
    if(!recipe) return;
    await navigator.clipboard.writeText("https://erossx.github.io/my-scales-support/share/#r="+token);
    document.getElementById("copy-status").textContent=messages[language].copied;
  } catch {document.getElementById("copy-status").textContent=messages[language].copyFailed;}
});
window.addEventListener("hashchange",readLink);
readLink();
