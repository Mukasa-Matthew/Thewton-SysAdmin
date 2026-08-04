import { BadRequestException } from '@nestjs/common';

import { validateSandboxedScript } from '../src/automation/script-sandbox';

describe('validateSandboxedScript', () => {
  const options = { maxChars: 500 };

  it('accepts allowlisted single commands', () => {
    expect(validateSandboxedScript('systemctl status nginx', options)).toBe(
      'systemctl status nginx',
    );
    expect(validateSandboxedScript('docker ps', options)).toBe('docker ps');
    expect(validateSandboxedScript('  journalctl -u nginx -n 20  ', options)).toBe(
      'journalctl -u nginx -n 20',
    );
  });

  it('rejects shell metacharacters', () => {
    expect(() => validateSandboxedScript('systemctl status nginx; rm -rf /', options)).toThrow(
      BadRequestException,
    );
    expect(() => validateSandboxedScript('docker ps | cat', options)).toThrow(BadRequestException);
    expect(() => validateSandboxedScript('echo $(whoami)', options)).toThrow(BadRequestException);
    expect(() => validateSandboxedScript('cat /etc/passwd > /tmp/x', options)).toThrow(
      BadRequestException,
    );
  });

  it('rejects multi-line and overlong input', () => {
    expect(() => validateSandboxedScript('systemctl status nginx\nrm -rf /', options)).toThrow(
      BadRequestException,
    );
    expect(() => validateSandboxedScript(`systemctl ${'a'.repeat(500)}`, options)).toThrow(
      BadRequestException,
    );
  });

  it('rejects non-allowlisted binaries', () => {
    expect(() => validateSandboxedScript('curl http://evil.example', options)).toThrow(
      BadRequestException,
    );
    expect(() => validateSandboxedScript('bash -c whoami', options)).toThrow(BadRequestException);
  });
});
