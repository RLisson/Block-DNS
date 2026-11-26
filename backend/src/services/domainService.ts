import type { Domain } from "../types/domain.js";
import { DomainModel } from "../models/domainModel.js";

/** Erro de regra de negócio com o status HTTP correspondente. */
export class DomainError extends Error {
    constructor(public readonly status: number, message: string) {
        super(message);
        this.name = 'DomainError';
    }
}

export const MAX_BATCH_SIZE = 10_000;
const PG_UNIQUE_VIOLATION = '23505';

export interface BatchCreateResult {
    added: Domain[];
    duplicates: string[];
    invalid: string[];
}

export interface BatchDeleteResult {
    removed: Domain[];
    notFound: string[];
    invalid: string[];
}

interface PreparedBatch {
    /** URLs normalizadas, válidas e únicas, na ordem de envio */
    unique: string[];
    /** Entradas que não são domínios válidos (como enviadas) */
    invalid: string[];
    /** Repetições dentro do próprio lote (como enviadas) */
    repeated: string[];
    /** URL normalizada -> primeira forma em que foi enviada */
    original: Map<string, string>;
}

function rethrowUniqueViolation(error: any): never {
    if (error?.code === PG_UNIQUE_VIOLATION) {
        throw new DomainError(409, 'Domínio já existe');
    }
    throw error;
}

export class DomainService {
    static validateDomain(url: string): boolean {
        try {
            return URL.canParse("https://" + url);
        }
        catch {
            return false;
        }
    }

    static normalizeDomain(url: string): string {
        return url.toLowerCase().trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    }

    static async search(term: string): Promise<Domain[]> {
        try {
            console.log('Searching for term:', term);
            return await DomainModel.Search(term);
        } catch (error) {
            console.error(error);
            throw error;
        }
    };

    static async getAll(): Promise<Domain[]> {
        try {
            return await DomainModel.getAll();
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    static async getById(id: number): Promise<string | null> {
        try {
            return await DomainModel.getById(id);
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    static async getByUrl(url: string): Promise<string | null> {
        try {
            return await DomainModel.getByUrl(url);
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    static async create(url: string): Promise<Domain> {
        console.log('Creating domain with URL:', url);
        const normalizedUrl = this.normalizeDomain(url);
        if (!this.validateDomain(normalizedUrl)) {
            throw new DomainError(400, 'URL inválida');
        }
        const created = await DomainModel.create(normalizedUrl);
        if (!created) {
            throw new DomainError(409, 'Domínio já existe');
        }
        return created;
    }

    /**
     * Valida, normaliza e deduplica um lote de URLs (compartilhado entre
     * inserção e remoção em lote). Entradas vazias são ignoradas.
     */
    private static prepareBatch(urls: unknown): PreparedBatch {
        if (!Array.isArray(urls)) {
            throw new DomainError(400, 'urls deve ser uma lista');
        }
        if (urls.length > MAX_BATCH_SIZE) {
            throw new DomainError(413, `Lote excede o limite de ${MAX_BATCH_SIZE} domínios`);
        }

        const batch: PreparedBatch = { unique: [], invalid: [], repeated: [], original: new Map() };

        for (const raw of urls) {
            if (typeof raw !== 'string' || !raw.trim()) continue;
            const normalized = this.normalizeDomain(raw);
            if (!normalized || !this.validateDomain(normalized)) {
                batch.invalid.push(raw);
                continue;
            }
            if (batch.original.has(normalized)) {
                batch.repeated.push(raw);
                continue;
            }
            batch.original.set(normalized, raw);
            batch.unique.push(normalized);
        }

        if (batch.unique.length === 0 && batch.invalid.length === 0 && batch.repeated.length === 0) {
            throw new DomainError(400, 'Nenhum domínio informado');
        }
        return batch;
    }

    static async createMany(urls: unknown): Promise<BatchCreateResult> {
        const { unique, invalid, repeated, original } = this.prepareBatch(urls);

        const added = await DomainModel.createMany(unique);
        const addedUrls = new Set(added.map(d => d.url));
        const duplicates = [
            ...repeated,
            ...unique.filter(u => !addedUrls.has(u)).map(u => original.get(u)!),
        ];

        return { added, duplicates, invalid };
    }

    static async deleteMany(urls: unknown): Promise<BatchDeleteResult> {
        // Repetições são descartadas: o domínio é removido uma única vez
        const { unique, invalid, original } = this.prepareBatch(urls);

        const removed = await DomainModel.deleteManyByUrl(unique);
        const removedUrls = new Set(removed.map(d => d.url));
        const notFound = unique.filter(u => !removedUrls.has(u)).map(u => original.get(u)!);

        return { removed, notFound, invalid };
    }

    static async update(id: number, url: string): Promise<string | null> {
        const normalizedUrl = this.normalizeDomain(url);
        if (!this.validateDomain(normalizedUrl)) {
            throw new DomainError(400, 'URL inválida');
        }
        try {
            return await DomainModel.update(id, normalizedUrl);
        } catch (error) {
            rethrowUniqueViolation(error);
        }
    }

    static async updateByUrl(oldUrl: string, newUrl: string): Promise<string | null> {
        const normalizedOldUrl = this.normalizeDomain(oldUrl);
        const normalizedNewUrl = this.normalizeDomain(newUrl);
        if (!this.validateDomain(normalizedNewUrl)) {
            throw new DomainError(400, 'URL inválida');
        }
        try {
            return await DomainModel.updateByUrl(normalizedOldUrl, normalizedNewUrl);
        } catch (error) {
            rethrowUniqueViolation(error);
        }
    }

    static async delete(id: number): Promise<boolean> {
        try {
            return await DomainModel.delete(id);
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    static async getPaginatedDomains(
        page: number = 1,
        limit: number = 10,
        sortBy: string = 'id',
        sortOrder: 'ASC' | 'DESC' = 'ASC',
        search?: string
    ): Promise<{
        data: any[];
        pagination: {
            page: number;
            limit: number;
            total: number;
            totalPages: number;
            hasNext: boolean;
            hasPrev: boolean;
        }
    }> {
        try {
            // Validar parâmetros
            const validatedPage = Math.max(1, Math.floor(page));
            const validatedLimit = Math.min(Math.max(1, Math.floor(limit)), 100); // Máximo de 100 itens por página
            const validSortOrders: ('ASC' | 'DESC')[] = ['ASC', 'DESC'];
            const validatedSortOrder = validSortOrders.includes(sortOrder) ? sortOrder : 'ASC';
            const searchTerm = search ? search.trim() : undefined;


            return await DomainModel.getAllPaginated(
                validatedPage,
                validatedLimit,
                sortBy,
                validatedSortOrder,
                searchTerm
            );
        } catch (error) {
            console.error('Erro ao buscar domínios paginados:', error);
            throw error;
        }
    }
}