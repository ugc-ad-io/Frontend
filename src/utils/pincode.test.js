import axios from 'axios';
import { lookupPincode } from './pincode';

jest.mock('axios', () => ({ get: jest.fn() }));

test('400701 uses the backend lookup and returns its city and state', async () => {
  axios.get.mockResolvedValue({ data: { city: 'Thane', state: 'Maharashtra' } });
  await expect(lookupPincode('400701')).resolves.toEqual({ city: 'Thane', state: 'Maharashtra' });
  expect(axios.get).toHaveBeenCalledWith(expect.stringContaining('/api/pincode/400701'));
});

test('only a genuine unknown pincode returns null; outages remain errors', async () => {
  axios.get.mockRejectedValue({ response: { status: 404 } });
  await expect(lookupPincode('999999')).resolves.toBeNull();
  const error = { response: { status: 502 } };
  axios.get.mockRejectedValue(error);
  await expect(lookupPincode('400701')).rejects.toBe(error);
});
