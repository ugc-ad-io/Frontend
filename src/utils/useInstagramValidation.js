import { useRef, useState } from 'react';
import axios from 'axios';
import { instagramHandle, instagramError } from './instagram';

export default function useInstagramValidation(value, api) {
  const current = useRef(value);
  current.current = value;
  const [result, setResult] = useState(null);
  const check = async () => {
    const snapshot = value;
    const username = instagramHandle(snapshot);
    if (!username) {
      setResult(String(snapshot || '').trim()
        ? { value: snapshot, status: 'invalid', msg: instagramError(snapshot) }
        : null);
      return false;
    }
    setResult({ value: snapshot, status: 'checking', msg: 'Checking Instagram…' });
    let next;
    try {
      const { data } = await axios.post(`${api}/validate/instagram`, { username });
      next = data.valid === true
        ? { status: 'valid', msg: 'Instagram account found.' }
        : { status: 'invalid', msg: data.reason === 'not_found'
          ? "This Instagram account doesn't exist. Check the username."
          : "We couldn't confirm this Instagram account. Please try again before submitting." };
    } catch {
      next = { status: 'invalid', msg: "Couldn't check Instagram. Please try again before submitting." };
    }
    if (current.current === snapshot) setResult({ value: snapshot, ...next });
    return current.current === snapshot && next.status === 'valid';
  };
  return { check, status: result?.value === value ? result : null };
}
