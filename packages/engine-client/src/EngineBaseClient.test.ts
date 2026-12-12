import { describe, expect, it } from '@jest/globals';
import { EngineBaseClient } from './EngineBaseClient';
import { EngineServerFailureError } from './types/EngineServerFailureError';

const ADDRESS = '0x0000000000000000000000000000000000000001';

function mockClient(status: number, data: unknown) {
  const client = new EngineBaseClient({ url: 'http://localhost' });
  // Replace the transport only, so axios still handles the response as usual
  client.axiosInstance.defaults.adapter = (config) =>
    Promise.resolve({ data, status, statusText: 'mock', headers: {}, config });
  return client;
}

describe('[engine-client]: response status handling', () => {
  it('includes the serialized body in unexpected response errors', async () => {
    const client = mockClient(400, {
      status: 'failure',
      error: 'Invalid signature',
      error_code: 2008,
    });

    // A non-200 JSON body must not be coerced to "[object Object]"
    await expect(client.getTxNonce(ADDRESS)).rejects.toThrow(
      'Unexpected response from server: 400 mock. Data: {"status":"failure","error":"Invalid signature","error_code":2008}',
    );
  });

  it('still throws EngineServerFailureError for failure bodies on HTTP 200', async () => {
    const client = mockClient(200, {
      status: 'failure',
      error: 'Invalid signature',
      error_code: 2008,
    });

    await expect(client.getTxNonce(ADDRESS)).rejects.toBeInstanceOf(
      EngineServerFailureError,
    );
  });
});
