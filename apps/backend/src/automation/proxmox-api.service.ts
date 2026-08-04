import { BadGatewayException, Injectable, Logger } from '@nestjs/common';

import type { ProxmoxConfig } from '../topology/proxmox-discovery.service';

/**
 * Minimal Proxmox API client for VM reboot / start / stop used by automation.
 * Separate from discovery so TopologyModule does not need to export internals.
 */
@Injectable()
export class ProxmoxApiService {
  private readonly logger = new Logger(ProxmoxApiService.name);

  async getVmStatus(config: ProxmoxConfig, node: string, vmid: string): Promise<string> {
    const data = await this.request<{ status?: string }>(
      config,
      `/api2/json/nodes/${encodeURIComponent(node)}/qemu/${encodeURIComponent(vmid)}/status/current`,
    );

    return data.status ?? 'unknown';
  }

  async rebootVm(config: ProxmoxConfig, node: string, vmid: string): Promise<void> {
    await this.post(
      config,
      `/api2/json/nodes/${encodeURIComponent(node)}/qemu/${encodeURIComponent(vmid)}/status/reboot`,
    );
  }

  async startVm(config: ProxmoxConfig, node: string, vmid: string): Promise<void> {
    await this.post(
      config,
      `/api2/json/nodes/${encodeURIComponent(node)}/qemu/${encodeURIComponent(vmid)}/status/start`,
    );
  }

  async stopVm(config: ProxmoxConfig, node: string, vmid: string): Promise<void> {
    await this.post(
      config,
      `/api2/json/nodes/${encodeURIComponent(node)}/qemu/${encodeURIComponent(vmid)}/status/stop`,
    );
  }

  private async post(config: ProxmoxConfig, path: string): Promise<void> {
    await this.request(config, path, 'POST');
  }

  private async request<T = unknown>(
    config: ProxmoxConfig,
    path: string,
    method: 'GET' | 'POST' = 'GET',
  ): Promise<T> {
    const base = config.host.replace(/\/$/, '');
    let response: Response;

    try {
      response = await fetch(`${base}${path}`, {
        method,
        headers: { Authorization: `PVEAPIToken=${config.tokenId}=${config.tokenSecret}` },
      });
    } catch (error) {
      this.logger.warn(`Proxmox unreachable: ${String(error)}`);
      throw new BadGatewayException('Proxmox API is unreachable');
    }

    if (!response.ok) {
      throw new BadGatewayException(`Proxmox API error (${response.status})`);
    }

    const body = (await response.json()) as { data: T };

    return body.data;
  }
}
