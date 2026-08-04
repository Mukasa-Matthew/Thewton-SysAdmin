import { Injectable, Logger } from '@nestjs/common';
import { Client } from 'ssh2';

import { AppConfigService } from '../config/app-config.service';

export interface SshConnection {
  host: string;
  port: number;
  username: string;
  privateKey: string;
}

export interface SshExecResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

/**
 * Shared SSH runner for automation: captures stdout/stderr/exitCode with a
 * hard timeout. Injectable so e2e tests can replace it with a stub.
 */
@Injectable()
export class SshExecutorService {
  private readonly logger = new Logger(SshExecutorService.name);

  constructor(private readonly config: AppConfigService) {}

  run(
    connection: SshConnection,
    command: string,
    timeoutMs = this.config.automationSshTimeoutMs,
  ): Promise<SshExecResult> {
    return new Promise((resolve, reject) => {
      const conn = new Client();
      let settled = false;
      let stdout = '';
      let stderr = '';
      let exitCode = 0;

      const finish = (error?: Error) => {
        if (settled) {
          return;
        }

        settled = true;
        clearTimeout(timer);
        conn.end();

        if (error) {
          reject(error);
          return;
        }

        resolve({ exitCode, stdout, stderr });
      };

      const timer = setTimeout(() => {
        this.logger.warn(`SSH command timed out after ${timeoutMs}ms: ${command}`);
        finish(new Error(`SSH command timed out after ${timeoutMs}ms`));
      }, timeoutMs);

      conn
        .on('ready', () => {
          conn.exec(command, (err, stream) => {
            if (err) {
              finish(err);
              return;
            }

            stream
              .on('data', (chunk: Buffer) => {
                stdout += chunk.toString('utf8');
              })
              .stderr.on('data', (chunk: Buffer) => {
                stderr += chunk.toString('utf8');
              });

            stream.on('close', (code: number | null) => {
              exitCode = code ?? 0;
              finish();
            });
          });
        })
        .on('error', (err) => {
          finish(err);
        })
        .connect({ ...connection, readyTimeout: this.config.sshConnectTimeoutMs });
    });
  }
}
