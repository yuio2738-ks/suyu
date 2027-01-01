// The tile cache owns the lifetime of each place and its search index.
const guideSearch = (() => {
  const initials = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  const normalize = text => text.normalize('NFC').toLowerCase()
    .replace(/[ᄀ-ᄒ]/g, c => initials[c.charCodeAt(0)-0x1100])
    .replace(/[\s·.,_‐‑–-]+/gu, '');
  const initialOf = c => initials[Math.floor((c.charCodeAt(0)-0xac00)/588)];
  const index = fields => fields.map(field => {
    const text = normalize(field);
    return {text, keys:text.replace(/[가-힣]/g, initialOf)};
  });

  function compile(token) {
    if (!/[ㄱ-ㅎ]/.test(token)) return field => field.text.includes(token);
    if (/^[ㄱ-ㅎ]+$/.test(token)) return field => field.keys.includes(token);
    // Mixed input such as 대한ㅂㅇ uses literal and initial matches at the same offset.
    return ({text, keys}) => {
      outer: for (let start=0; start<=text.length-token.length; start++) {
        for (let j=0; j<token.length; j++) {
          if (token[j]!==text[start+j] && token[j]!==keys[start+j]) continue outer;
        }
        return true;
      }
      return false;
    };
  }

  function filter(query) {
    const terms = query.trim().split(/\s+/u).map(normalize).filter(Boolean).map(compile);
    return fields => terms.length > 0 && terms.every(matches => fields.some(matches));
  }
  return {index, filter};
})();
