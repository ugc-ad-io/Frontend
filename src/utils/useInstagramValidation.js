import { useRef, useState } from 'react';
import axios from 'axios';
import { instagramHandle, instagramError } from './instagram';

export default function useInstagramValidation(value, api) {
  const current = useRef(value);
  current.current = value;
  const [result, setResult] = useState(null);
  const accepted = useRef(null);
  const check = async () => {
    const snapshot = value;
    const username = instagramHandle(snapshot);
    if (!username) {
      setResult(String(snapshot || '').trim()
        ? { value: snapshot, status: 'invalid', msg: instagramError(snapshot) }
        : null);
      return false;
    }
    if (accepted.current === snapshot) return current.current === snapshot;
    setResult({ value: snapshot, status: 'checking', msg: 'Checking Instagram…' });
    let next;
    try {
      const { data } = await axios.post(`${api}/validate/instagram`, { username });
      next = data.valid === true
        ? { status: 'valid', msg: 'Instagram account found.' }
        : data.uncertain === true
          ? { status: 'warning', msg: "Instagram link format is valid. We couldn't confirm the account right now, but you can still submit." }
        : { status: 'invalid', msg: data.reason === 'not_found'
          ? "This Instagram account doesn't exist. Check the username."
          : "We couldn't confirm this Instagram account. Please try again before submitting." };
    } catch (error) {
      next = [401, 403].includes(error.response?.status)
        ? { status: 'invalid', msg: 'Please sign in again to continue.' }
        : { status: 'warning', msg: "Instagram checking is unavailable. Your link format is valid and you can still submit." };
    }
    if (current.current === snapshot) setResult({ value: snapshot, ...next });
    const canSubmit = current.current === snapshot && ['valid', 'warning'].includes(next.status);
    if (canSubmit) accepted.current = snapshot;
    return canSubmit;
  };
  return { check, status: result?.value === value ? result : null };
}
