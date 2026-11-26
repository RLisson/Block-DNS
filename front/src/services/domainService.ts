import axios from "axios";
import type { Domain } from "../types/domain";
import api from "./api";

export interface ScpStatus {
  enabled: boolean;
  configured: boolean;
  sshConnection?: { tested: boolean; success?: boolean; message?: string; reason?: string };
}

export interface BatchAddResult {
  added: Domain[];
  duplicates: string[];
  invalid: string[];
  /** duplicates + invalid (ou o lote inteiro, se a requisição falhou) */
  failed: string[];
  /** Mensagem quando a requisição inteira falhou */
  error?: string;
}

/** Extrai a mensagem de erro enviada pelo backend, se houver. */
export function errorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    return error.response?.data?.error
      ?? error.response?.data?.message
      ?? (error.response ? `Erro HTTP ${error.response.status}` : 'Sem conexão com o servidor');
  }
  return error instanceof Error ? error.message : 'Erro desconhecido';
}

export default class domainService {
  static async deleteDomain(id: number): Promise<boolean> 
  {
    const response = await api.delete(`/domains/${id}`);
    return response.data.success;
  }

  static async updateDomain(id: number, url: string): Promise<Domain> 
  {
    const response = await api.put(`/domains/${id}`, { url });
    return response.data.success;
  }
  
  static async createDomain(urls: string[]): Promise<BatchAddResult> {
    const nonEmpty = urls.filter(url => url.trim());
    if (nonEmpty.length === 0) {
      return { added: [], duplicates: [], invalid: [], failed: [] };
    }

    try {
      // Uma única requisição para o lote inteiro
      const response = await api.post(`/domains/batch`, { urls: nonEmpty });
      const { added, duplicates, invalid } = response.data.data as {
        added: Domain[];
        duplicates: string[];
        invalid: string[];
      };
      return { added, duplicates, invalid, failed: [...duplicates, ...invalid] };
    } catch (error) {
      const message = errorMessage(error);
      console.log(`Falha ao adicionar lote de domínios: ${message}`);
      // Nada foi confirmado pelo servidor: devolve o lote inteiro como falha
      return { added: [], duplicates: [], invalid: [], failed: nonEmpty, error: message };
    }
  }

  /** Remove um lote de domínios em uma única requisição. */
  static async deleteDomains(urls: string[]): Promise<{ removed: Domain[]; notFound: string[]; invalid: string[] }> {
    try {
      const response = await api.post(`/domains/batch-delete`, { urls });
      return response.data.data;
    } catch (error) {
      throw new Error(errorMessage(error));
    }
  }

  static async search(term: string): Promise<Domain[]> {
    const response = await api.get(`/domains/search?term=` + term);
    return response.data.data;
  }

  /** Situação do envio da zona ao servidor DNS (SCP). */
  static async getScpStatus(): Promise<ScpStatus> {
    const response = await api.get(`/domains/scp-status`);
    return response.data.data;
  }

  static async saveRpz(): Promise<boolean> {
    try {
      const response = await api.get(`/domains/rpz`);
      return response.data.success;
    } catch (error) {
      console.error('Erro ao gerar arquivo RPZ:', error);
      return false;
    }
  }
}