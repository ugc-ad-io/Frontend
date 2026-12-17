import axios from 'axios';

const API = `${process.env.REACT_APP_BACKEND_URL || 'http://localhost:8000'}/api`;

// { city, state } when found, null when there is no such pincode.
// Throws when the lookup itself is down, so the form doesn't blame the pincode.
export const lookupPincode = async (pin) => {
  try {
    return (await axios.get(`${API}/pincode/${pin}`)).data;
  } catch (error) {
    if (error?.response?.status === 404) return null;
    throw error;
  }
};
