import { useCallback } from 'react';
import { useAuth } from '../auth.jsx';
import { request } from './api.js';

// request() for signed-in screens: a 401 ends the session and returns the user to the sign-in page.
export function useApi() {
  const { expire } = useAuth();
  return useCallback(async (path, options) => {
    try {
      return await request(path, options);
    } catch (error) {
      if (error.status === 401) expire();
      throw error;
    }
  }, [expire]);
}
