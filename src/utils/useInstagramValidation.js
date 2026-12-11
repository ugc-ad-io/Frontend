import { useState } from 'react';
import { instagramHandle, instagramError } from './instagram';

// Setup checks the entered format only; it does not verify account existence.
export default function useInstagramValidation(value) {
  const [result, setResult] = useState(null);
  const check = async () => {
    const hasValue = Boolean(String(value || '').trim());
    const valid = Boolean(instagramHandle(value));
    setResult(hasValue ? {
      value, status: valid ? 'valid' : 'invalid',
      msg: valid ? 'Instagram profile link format is valid.' : instagramError(value),
    } : null);
    return valid;
  };
  return { check, status: result?.value === value ? result : null };
}
