import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Client } from '@elastic/elasticsearch';

const PRODUCTS_INDEX = 'products';

const INDEX_MAPPING = {
  settings: {
    analysis: {
      analyzer: {
        vi_standard: {
          type: 'standard',
          max_token_length: 255,
        },
      },
    },
    index: {
      number_of_shards: 1,
      number_of_replicas: 0,
    },
  },
  mappings: {
    properties: {
      name:        { type: 'text', analyzer: 'vi_standard', boost: 3 },
      brand:       { type: 'text', analyzer: 'vi_standard', boost: 2,
                     fields: { keyword: { type: 'keyword' } } },
      description: { type: 'text', analyzer: 'vi_standard' },
      sku:         { type: 'keyword', boost: 4 },
      barcode:     { type: 'keyword' },
      slug:        { type: 'keyword' },
      status:      { type: 'keyword' },
      isDeleted:   { type: 'boolean' },
      topNotes:    { type: 'text', analyzer: 'vi_standard' },
      middleNotes: { type: 'text', analyzer: 'vi_standard' },
      baseNotes:   { type: 'text', analyzer: 'vi_standard' },
      scentFamily: { type: 'keyword' },
      concentration: { type: 'keyword' },
      gender:      { type: 'keyword' },
      season:      { type: 'keyword' },
      occasion:    { type: 'keyword' },
      retailPrice: { type: 'double' },
      wholesalePrice: { type: 'double' },
      ratingAvg:   { type: 'float' },
      availableStock: { type: 'integer' },
      channelWebsite: { type: 'boolean' },
      channelPos:  { type: 'boolean' },
      imageUrl:    { type: 'keyword', index: false },
      createdAt:   { type: 'date' },
    },
  },
};

@Injectable()
export class ElasticsearchClientService implements OnModuleInit {
  private readonly logger = new Logger(ElasticsearchClientService.name);
  private client: Client | null = null;
  private _available = false;

  constructor(private readonly config: ConfigService) {}

  get available() { return this._available; }
  get raw() { return this.client; }

  async onModuleInit() {
    const node = this.config.get<string>('ELASTICSEARCH_NODE');
    if (!node) {
      this.logger.warn('ELASTICSEARCH_NODE not set — running in MongoDB-only mode');
      return;
    }
    try {
      this.client = new Client({ node, requestTimeout: 5000 });
      await this.client.ping();
      this._available = true;
      this.logger.log(`Elasticsearch connected: ${node}`);
      await this.ensureIndex();
    } catch (e: any) {
      this.logger.warn(`Elasticsearch unavailable (${e.message}) — falling back to MongoDB search`);
      this._available = false;
    }
  }

  private async ensureIndex() {
    if (!this.client) return;
    try {
      const exists = await this.client.indices.exists({ index: PRODUCTS_INDEX });
      if (!exists) {
        await this.client.indices.create({ index: PRODUCTS_INDEX, body: INDEX_MAPPING } as any);
        this.logger.log(`Created Elasticsearch index: ${PRODUCTS_INDEX}`);
      }
    } catch (e: any) {
      this.logger.warn(`Could not ensure ES index: ${e.message}`);
    }
  }

  /** Index or update a product document */
  async indexProduct(product: any) {
    if (!this.client || !this._available) return;
    try {
      const doc = this.toDoc(product);
      await this.client.index({
        index: PRODUCTS_INDEX,
        id: product._id?.toString(),
        document: doc,
      });
    } catch (e: any) {
      this.logger.warn(`ES indexProduct error: ${e.message}`);
    }
  }

  /** Remove a product from the index */
  async removeProduct(id: string) {
    if (!this.client || !this._available) return;
    try {
      await this.client.delete({ index: PRODUCTS_INDEX, id });
    } catch (e: any) {
      this.logger.warn(`ES removeProduct error: ${e.message}`);
    }
  }

  /** Bulk index all products */
  async bulkIndex(products: any[]) {
    if (!this.client || !this._available) return 0;
    const ops: any[] = [];
    for (const p of products) {
      ops.push({ index: { _index: PRODUCTS_INDEX, _id: p._id?.toString() } });
      ops.push(this.toDoc(p));
    }
    if (ops.length === 0) return 0;
    try {
      const res = await this.client.bulk({ operations: ops, refresh: true });
      return res.items.length;
    } catch (e: any) {
      this.logger.warn(`ES bulkIndex error: ${e.message}`);
      return 0;
    }
  }

  /** Full-text search with filters */
  async search(params: {
    q?: string;
    brand?: string;
    gender?: string;
    concentration?: string;
    scentFamily?: string;
    season?: string;
    occasion?: string;
    minPrice?: number;
    maxPrice?: number;
    sortBy?: string;
    page?: number;
    limit?: number;
  }) {
    if (!this.client || !this._available) return null;

    const { q, page = 1, limit = 20 } = params;
    const from = (page - 1) * limit;

    const must: any[] = [
      { term: { isDeleted: false } },
      { term: { status: 'active' } },
      { term: { channelWebsite: true } },
    ];

    if (q) {
      must.push({
        multi_match: {
          query: q,
          fields: ['name^3', 'brand^2', 'sku^4', 'description', 'topNotes', 'middleNotes', 'baseNotes'],
          type: 'best_fields',
          fuzziness: 'AUTO',
          prefix_length: 1,
        },
      });
    }

    const filter: any[] = [];
    if (params.brand) filter.push({ term: { 'brand.keyword': params.brand } });
    if (params.gender) filter.push({ term: { gender: params.gender } });
    if (params.concentration) filter.push({ term: { concentration: params.concentration } });
    if (params.scentFamily) filter.push({ term: { scentFamily: params.scentFamily } });
    if (params.season) filter.push({ term: { season: params.season } });
    if (params.occasion) filter.push({ term: { occasion: params.occasion } });
    if (params.minPrice || params.maxPrice) {
      const rangeClause: any = {};
      if (params.minPrice) rangeClause.gte = params.minPrice;
      if (params.maxPrice) rangeClause.lte = params.maxPrice;
      filter.push({ range: { retailPrice: rangeClause } });
    }

    let sort: any[] = [{ _score: 'desc' }, { createdAt: 'desc' }];
    if (params.sortBy === 'price_asc') sort = [{ retailPrice: 'asc' }];
    else if (params.sortBy === 'price_desc') sort = [{ retailPrice: 'desc' }];
    else if (params.sortBy === 'rating') sort = [{ ratingAvg: 'desc' }, { _score: 'desc' }];
    else if (params.sortBy === 'newest') sort = [{ createdAt: 'desc' }];

    try {
      const res = await this.client.search({
        index: PRODUCTS_INDEX,
        from,
        size: limit,
        query: { bool: { must, filter } },
        sort,
        _source: ['name', 'slug', 'sku', 'brand', 'imageUrl', 'retailPrice', 'wholesalePrice',
                  'ratingAvg', 'availableStock', 'gender', 'concentration', 'scentFamily', 'status'],
      });

      const total = typeof res.hits.total === 'number' ? res.hits.total : (res.hits.total as any)?.value ?? 0;
      const ids = res.hits.hits.map((h: any) => h._id as string);
      return { ids, total };
    } catch (e: any) {
      this.logger.warn(`ES search error: ${e.message}`);
      return null;
    }
  }

  /** Autocomplete suggestions */
  async suggest(q: string): Promise<string[] | null> {
    if (!this.client || !this._available) return null;
    try {
      const res = await this.client.search({
        index: PRODUCTS_INDEX,
        size: 8,
        query: {
          bool: {
            must: [
              { term: { status: 'active' } },
              { term: { isDeleted: false } },
              {
                multi_match: {
                  query: q,
                  fields: ['name^2', 'brand'],
                  type: 'phrase_prefix',
                },
              },
            ],
          },
        },
        _source: ['name', 'brand'],
      });

      const suggestions = new Set<string>();
      for (const hit of res.hits.hits) {
        const src = hit._source as any;
        if (src?.name?.toLowerCase().includes(q.toLowerCase())) suggestions.add(src.name);
        if (src?.brand?.toLowerCase().includes(q.toLowerCase())) suggestions.add(src.brand);
      }
      return Array.from(suggestions).slice(0, 8);
    } catch (e: any) {
      this.logger.warn(`ES suggest error: ${e.message}`);
      return null;
    }
  }

  private toDoc(product: any) {
    const p = product.toObject ? product.toObject() : product;
    return {
      name: p.name,
      brand: p.brand,
      description: p.description,
      sku: p.sku,
      barcode: p.barcode,
      slug: p.slug,
      status: p.status,
      isDeleted: p.isDeleted ?? false,
      topNotes: p.attributes?.topNotes?.join(' ') ?? '',
      middleNotes: p.attributes?.middleNotes?.join(' ') ?? '',
      baseNotes: p.attributes?.baseNotes?.join(' ') ?? '',
      scentFamily: p.attributes?.scentFamily,
      concentration: p.attributes?.concentration,
      gender: p.attributes?.gender,
      season: p.attributes?.season ?? [],
      occasion: p.attributes?.occasion ?? [],
      retailPrice: p.pricing?.retailPrice ?? 0,
      wholesalePrice: p.pricing?.wholesalePrice ?? 0,
      ratingAvg: p.ratings?.average ?? 0,
      availableStock: p.inventory?.availableStock ?? 0,
      channelWebsite: p.channels?.website ?? true,
      channelPos: p.channels?.pos ?? false,
      imageUrl: p.images?.[0]?.url ?? '',
      createdAt: p.createdAt ?? new Date(),
    };
  }
}
