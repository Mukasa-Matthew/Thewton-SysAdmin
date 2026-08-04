import { BadRequestException } from '@nestjs/common';
import { AutomationActionType } from '@prisma/client';

import { validateSandboxedScript } from './script-sandbox';

const SAFE_UNIT = /^[a-zA-Z0-9@._-]+$/;
const SAFE_CONTAINER = /^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/;
const SAFE_NODE = /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/;
const SAFE_VMID = /^\d+$/;

export type ActionParams = Record<string, unknown>;

export interface BuiltCommand {
  /** Shell command to run over SSH, or null when execution uses the Proxmox API. */
  sshCommand: string | null;
  /** Present when RESTART_VM should use Proxmox HTTP API. */
  proxmox?: { node: string; vmid: string };
  /** Normalized params used for snapshots / rollback. */
  params: ActionParams;
}

function asString(params: ActionParams, key: string): string {
  const value = params[key];

  if (typeof value !== 'string' || !value.trim()) {
    throw new BadRequestException(`params.${key} is required`);
  }

  return value.trim();
}

function asOptionalString(params: ActionParams, key: string): string | undefined {
  const value = params[key];

  if (value === undefined || value === null || value === '') {
    return undefined;
  }

  if (typeof value !== 'string') {
    throw new BadRequestException(`params.${key} must be a string`);
  }

  return value.trim();
}

/** Builds and validates the exact command for an automation action type. */
export function buildActionCommand(
  type: AutomationActionType,
  params: ActionParams,
  scriptMaxChars: number,
): BuiltCommand {
  switch (type) {
    case 'RESTART_SERVICE': {
      const unit = asString(params, 'unit');

      if (!SAFE_UNIT.test(unit)) {
        throw new BadRequestException('params.unit contains invalid characters');
      }

      return {
        sshCommand: `systemctl restart ${unit}`,
        params: { unit },
      };
    }

    case 'RESTART_CONTAINER': {
      const containerId = asString(params, 'containerId');

      if (!SAFE_CONTAINER.test(containerId)) {
        throw new BadRequestException('params.containerId contains invalid characters');
      }

      return {
        sshCommand: `docker restart ${containerId}`,
        params: { containerId },
      };
    }

    case 'RESTART_VM': {
      const vmid = asString(params, 'vmid');

      if (!SAFE_VMID.test(vmid)) {
        throw new BadRequestException('params.vmid must be a numeric VM id');
      }

      const node = asOptionalString(params, 'node');

      if (node) {
        if (!SAFE_NODE.test(node)) {
          throw new BadRequestException('params.node contains invalid characters');
        }

        return {
          sshCommand: null,
          proxmox: { node, vmid },
          params: { vmid, node },
        };
      }

      return {
        sshCommand: `qm reboot ${vmid}`,
        params: { vmid },
      };
    }

    case 'RUN_SCRIPT': {
      const script = validateSandboxedScript(asString(params, 'script'), {
        maxChars: scriptMaxChars,
      });

      return {
        sshCommand: script,
        params: { script },
      };
    }

    default:
      throw new BadRequestException(`Unsupported action type: ${String(type)}`);
  }
}

/** Builds the SSH command that restores prior state from a rollback snapshot. */
export function buildRollbackCommand(
  type: AutomationActionType,
  snapshot: ActionParams,
): { sshCommand: string | null; proxmox?: { node: string; vmid: string; action: 'start' | 'stop' } } {
  switch (type) {
    case 'RESTART_SERVICE': {
      const unit = asString(snapshot, 'unit');
      const activeState = asString(snapshot, 'activeState');

      if (activeState === 'active' || activeState === 'activating') {
        return { sshCommand: `systemctl start ${unit}` };
      }

      return { sshCommand: `systemctl stop ${unit}` };
    }

    case 'RESTART_CONTAINER': {
      const containerId = asString(snapshot, 'containerId');
      const state = asString(snapshot, 'state').toLowerCase();

      if (state === 'running') {
        return { sshCommand: `docker start ${containerId}` };
      }

      return { sshCommand: `docker stop ${containerId}` };
    }

    case 'RESTART_VM': {
      const vmid = asString(snapshot, 'vmid');
      const status = asString(snapshot, 'status').toLowerCase();
      const node = asOptionalString(snapshot, 'node');
      const action: 'start' | 'stop' = status === 'running' ? 'start' : 'stop';

      if (node) {
        return { sshCommand: null, proxmox: { node, vmid, action } };
      }

      return { sshCommand: `qm ${action} ${vmid}` };
    }

    case 'RUN_SCRIPT':
      throw new BadRequestException('RUN_SCRIPT actions cannot be rolled back automatically');

    default:
      throw new BadRequestException(`Unsupported action type: ${String(type)}`);
  }
}
