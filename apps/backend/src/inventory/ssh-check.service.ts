import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { Client } from 'ssh2';

import { AppConfigService } from '../config/app-config.service';
import { ServersService, type ServerView } from './servers.service';
import { SshKeysService } from './ssh-keys.service';

export interface CheckResult {
  reachable: boolean;
  error?: string;
  osName?: string | null;
  osVersion?: string | null;
  kernel?: string | null;
  arch?: string | null;
}

const DETECT_COMMAND = 'cat /etc/os-release 2>/dev/null; echo "---AINA---"; uname -r; uname -m';

/** Parses `/etc/os-release` + `uname` output produced by DETECT_COMMAND. */
export function parseDetectOutput(output: string): Pick<
  CheckResult,
  'osName' | 'osVersion' | 'kernel' | 'arch'
> {
  const [osRelease = '', unameSection = ''] = output.split('---AINA---');
  const fields = new Map<string, string>();

  for (const line of osRelease.split('\n')) {
    const match = /^([A-Z_]+)=("?)(.*)\2\s*$/.exec(line.trim());

    if (match) {
      fields.set(match[1], match[3]);
    }
  }

  const [kernel, arch] = unameSection
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  return {
    osName: fields.get('NAME') ?? fields.get('PRETTY_NAME') ?? null,
    osVersion: fields.get('VERSION_ID') ?? fields.get('VERSION') ?? null,
    kernel: kernel ?? null,
    arch: arch ?? null,
  };
}

@Injectable()
export class SshCheckService {
  private readonly logger = new Logger(SshCheckService.name);

  constructor(
    private readonly servers: ServersService,
    private readonly sshKeys: SshKeysService,
    private readonly config: AppConfigService,
  ) {}

  /** Connects to the server over SSH, detects OS metadata, and persists the result. */
  async check(orgId: string, serverId: string): Promise<CheckResult & { server: ServerView }> {
    const server = await this.servers.get(orgId, serverId);

    if (!server.sshKeyId || !server.sshUsername) {
      throw new BadRequestException(
        'Server needs an SSH username and SSH key before it can be checked',
      );
    }

    const privateKey = await this.sshKeys.getDecryptedPrivateKey(orgId, server.sshKeyId);
    let result: CheckResult;

    try {
      const output = await this.runCommand(
        { host: server.hostname, port: server.port, username: server.sshUsername, privateKey },
        DETECT_COMMAND,
      );

      result = { reachable: true, ...parseDetectOutput(output) };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);

      this.logger.warn(`SSH check failed for server ${server.name}: ${message}`);
      result = { reachable: false, error: message };
    }

    await this.servers.recordCheckResult(serverId, result);

    return { ...result, server: await this.servers.get(orgId, serverId) };
  }

  /** Executes a command over SSH and returns stdout (shared with discovery). */
  runCommand(
    connection: { host: string; port: number; username: string; privateKey: string },
    command: string,
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      const conn = new Client();

      conn
        .on('ready', () => {
          conn.exec(command, (err, stream) => {
            if (err) {
              conn.end();
              reject(err);
              return;
            }

            let stdout = '';

            stream
              .on('data', (chunk: Buffer) => {
                stdout += chunk.toString('utf8');
              })
              .on('close', () => {
                conn.end();
                resolve(stdout);
              })
              .stderr.resume();
          });
        })
        .on('error', (err) => {
          reject(err);
        })
        .connect({ ...connection, readyTimeout: this.config.sshConnectTimeoutMs });
    });
  }
}
