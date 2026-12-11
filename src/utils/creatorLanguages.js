export const languageKey = (value) => String(value || '').trim().toLowerCase();
export const languageSelected = (values, key) => key === 'any' ? values.length === 0 : values.includes(languageKey(key));
export const toggleLanguage = (values, key) => key === 'any' ? []
  : values.includes(languageKey(key)) ? values.filter((v) => v !== languageKey(key)) : [...values, languageKey(key)];
export const matchesLanguages = (creator, selected) => !selected.length
  || (Array.isArray(creator.languages) ? creator.languages : String(creator.languages || '').split(',')).some((v) => selected.includes(languageKey(v)));
