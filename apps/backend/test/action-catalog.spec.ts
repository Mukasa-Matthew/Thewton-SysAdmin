import { BadRequestException } from '@nestjs/common';

import {
  buildActionCommand,
  buildRollbackCommand,
} from '../src/automation/action-catalog';

describe('action catalog', () => {
  it('builds restart service / container / vm / script commands', () => {
    expect(buildActionCommand('RESTART_SERVICE', { unit: 'nginx' }, 500)).toEqual({
      sshCommand: 'systemctl restart nginx',
      params: { unit: 'nginx' },
    });

    expect(
      buildActionCommand('RESTART_CONTAINER', { containerId: 'abc123' }, 500),
    ).toEqual({
      sshCommand: 'docker restart abc123',
      params: { containerId: 'abc123' },
    });

    expect(buildActionCommand('RESTART_VM', { vmid: '101' }, 500)).toEqual({
      sshCommand: 'qm reboot 101',
      params: { vmid: '101' },
    });

    expect(
      buildActionCommand('RESTART_VM', { vmid: '101', node: 'pve' }, 500),
    ).toEqual({
      sshCommand: null,
      proxmox: { node: 'pve', vmid: '101' },
      params: { vmid: '101', node: 'pve' },
    });

    expect(
      buildActionCommand('RUN_SCRIPT', { script: 'systemctl reload nginx' }, 500),
    ).toEqual({
      sshCommand: 'systemctl reload nginx',
      params: { script: 'systemctl reload nginx' },
    });
  });

  it('rejects invalid params', () => {
    expect(() => buildActionCommand('RESTART_SERVICE', { unit: 'nginx;id' }, 500)).toThrow(
      BadRequestException,
    );
    expect(() => buildActionCommand('RESTART_VM', { vmid: 'vm-x' }, 500)).toThrow(
      BadRequestException,
    );
    expect(() => buildActionCommand('RUN_SCRIPT', { script: 'rm -rf /' }, 500)).toThrow(
      BadRequestException,
    );
  });

  it('builds rollback commands from snapshots', () => {
    expect(
      buildRollbackCommand('RESTART_SERVICE', { unit: 'nginx', activeState: 'active' }),
    ).toEqual({ sshCommand: 'systemctl start nginx' });

    expect(
      buildRollbackCommand('RESTART_SERVICE', { unit: 'nginx', activeState: 'inactive' }),
    ).toEqual({ sshCommand: 'systemctl stop nginx' });

    expect(
      buildRollbackCommand('RESTART_CONTAINER', {
        containerId: 'abc',
        state: 'running',
      }),
    ).toEqual({ sshCommand: 'docker start abc' });

    expect(
      buildRollbackCommand('RESTART_VM', { vmid: '101', status: 'running' }),
    ).toEqual({ sshCommand: 'qm start 101' });

    expect(() =>
      buildRollbackCommand('RUN_SCRIPT', { kind: 'script' }),
    ).toThrow(BadRequestException);
  });
});
