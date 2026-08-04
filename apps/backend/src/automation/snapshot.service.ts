import { Injectable } from '@nestjs/common';
import { AutomationActionType, type Prisma } from '@prisma/client';

import type { ProxmoxConfig } from '../topology/proxmox-discovery.service';
import type { ActionParams } from './action-catalog';
import { ProxmoxApiService } from './proxmox-api.service';
import { SshExecutorService, type SshConnection } from './ssh-executor.service';

export interface SnapshotCapture {
  snapshot: ActionParams;
  precheckCommand: string;
  precheckExitCode: number;
  precheckStdout: string;
  precheckStderr: string;
}

@Injectable()
export class SnapshotService {
  constructor(
    private readonly ssh: SshExecutorService,
    private readonly proxmox: ProxmoxApiService,
  ) {}

  async capture(
    type: AutomationActionType,
    params: ActionParams,
    connection: SshConnection | null,
    proxmoxConfig: ProxmoxConfig | null,
  ): Promise<SnapshotCapture> {
    switch (type) {
      case 'RESTART_SERVICE': {
        const unit = String(params.unit);
        const command = `systemctl show ${unit} -p ActiveState --value`;
        this.requireSsh(connection);
        const result = await this.ssh.run(connection, command);

        return {
          snapshot: { unit, activeState: result.stdout.trim() || 'unknown' },
          precheckCommand: command,
          precheckExitCode: result.exitCode,
          precheckStdout: result.stdout,
          precheckStderr: result.stderr,
        };
      }

      case 'RESTART_CONTAINER': {
        const containerId = String(params.containerId);
        const command = `docker inspect -f '{{.State.Status}}' ${containerId}`;
        this.requireSsh(connection);
        const result = await this.ssh.run(connection, command);

        return {
          snapshot: { containerId, state: result.stdout.trim() || 'unknown' },
          precheckCommand: command,
          precheckExitCode: result.exitCode,
          precheckStdout: result.stdout,
          precheckStderr: result.stderr,
        };
      }

      case 'RESTART_VM': {
        const vmid = String(params.vmid);
        const node = typeof params.node === 'string' ? params.node : undefined;

        if (node && proxmoxConfig) {
          const status = await this.proxmox.getVmStatus(proxmoxConfig, node, vmid);
          const command = `POST /nodes/${node}/qemu/${vmid}/status/current`;

          return {
            snapshot: { vmid, node, status },
            precheckCommand: command,
            precheckExitCode: 0,
            precheckStdout: status,
            precheckStderr: '',
          };
        }

        const command = `qm status ${vmid}`;
        this.requireSsh(connection);
        const result = await this.ssh.run(connection, command);
        const statusMatch = /status:\s*(\S+)/i.exec(result.stdout);
        const status = statusMatch?.[1] ?? (result.stdout.trim() || 'unknown');

        return {
          snapshot: { vmid, status },
          precheckCommand: command,
          precheckExitCode: result.exitCode,
          precheckStdout: result.stdout,
          precheckStderr: result.stderr,
        };
      }

      case 'RUN_SCRIPT':
        return {
          snapshot: { kind: 'script', note: 'no automatic rollback' },
          precheckCommand: 'noop',
          precheckExitCode: 0,
          precheckStdout: '',
          precheckStderr: '',
        };

      default:
        return {
          snapshot: {},
          precheckCommand: 'noop',
          precheckExitCode: 0,
          precheckStdout: '',
          precheckStderr: '',
        };
    }
  }

  asJson(snapshot: ActionParams): Prisma.InputJsonValue {
    return snapshot as Prisma.InputJsonValue;
  }

  private requireSsh(connection: SshConnection | null): asserts connection is SshConnection {
    if (!connection) {
      throw new Error('SSH connection required for this action');
    }
  }
}
