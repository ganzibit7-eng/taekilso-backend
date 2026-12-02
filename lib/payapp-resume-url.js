'use strict';
module.exports = function resumeUrl(raw) {
 try {
  const url=new URL(raw);
  if(!['http:','https:'].includes(url.protocol) || !['payapp.kr','www.payapp.kr','lite.payapp.kr'].includes(url.hostname) ||
     url.username || url.password || url.port || url.pathname==='/')return null;
  url.protocol='https:';
  return url.href;
 }catch{return null;}
};
