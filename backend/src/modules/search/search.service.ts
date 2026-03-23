import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Product, ProductDocument } from '../products/schemas/product.schema';
import { ElasticsearchClientService } from './elasticsearch-client.service';
import { getPaginationMeta } from '../../common/utils/pagination';

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

@Injectable()
export class SearchService {
  constructor(
    @InjectModel(Product.name) private productModel: Model<ProductDocument>,
    private readonly esClient: ElasticsearchClientService,
  ) {}

  // ─── Public API ─────────────────────────────────────────────────────────────

  async searchProducts(query: {
    q?: string;
    brand?: string;
    scentFamily?: string;
    concentration?: string;
    gender?: string;
    minPrice?: number;
    maxPrice?: number;
    season?: string;
    occasion?: string;
    longevity?: string;
    origin?: string;
    volume?: number;
    sortBy?: string;
    page?: number;
    limit?: number;
  }) {
    const page  = Math.max(1, Number(query.page)  || 1);
    const limit = Math.min(50, Number(query.limit) || 20);

    // ── Try Elasticsearch first ──────────────────────────────────────────────
    if (this.esClient.available) {
      const esResult = await this.esClient.search({ ...query, page, limit });
      if (esResult) {
        const { ids, total } = esResult;
        if (ids.length === 0) {
          return { data: { items: [], total: 0, page, limit, totalPages: 0 } };
        }
        // Fetch full docs from MongoDB (ES stores only a subset) in original order
        const docs = await this.productModel
          .find({ _id: { $in: ids } })
          .select('name slug sku brand images pricing ratings inventory.availableStock attributes.gender attributes.concentration attributes.scentFamily status');

        // Re-sort to match ES relevance order
        const docMap = new Map(docs.map(d => [d._id.toString(), d]));
        const ordered = ids.map(id => docMap.get(id)).filter(Boolean);

        return { data: { items: ordered, total, page, limit, ...getPaginationMeta(total, page, limit) } };
      }
    }

    // ── MongoDB fallback ─────────────────────────────────────────────────────
    return this.mongoSearch(query, page, limit);
  }

  async getSuggestions(q: string) {
    if (!q || q.length < 2) return { data: [] };

    if (this.esClient.available) {
      const suggestions = await this.esClient.suggest(q);
      if (suggestions) return { data: suggestions };
    }

    // MongoDB fallback
    const products = await this.productModel.find({
      isDeleted: false, status: 'active',
      $or: [{ name: new RegExp(q, 'i') }, { brand: new RegExp(q, 'i') }],
    }).select('name brand').limit(10);

    const set = new Set<string>();
    products.forEach(p => {
      if (p.name?.toLowerCase().includes(q.toLowerCase())) set.add(p.name);
      if (p.brand?.toLowerCase().includes(q.toLowerCase())) set.add(p.brand);
    });
    return { data: Array.from(set).slice(0, 8) };
  }

  async getFilters() {
    const base = { isDeleted: false, status: 'active' };
    const [brands, scentFamilies, concentrations, occasions, volumes, longevities, origins] = await Promise.all([
      this.productModel.distinct('brand', base),
      this.productModel.distinct('attributes.scentFamily', base),
      this.productModel.distinct('attributes.concentration', base),
      this.productModel.distinct('attributes.occasion', base),
      this.productModel.distinct('attributes.volume', base),
      this.productModel.distinct('attributes.longevity', base),
      this.productModel.distinct('attributes.origin', base),
    ]);
    return {
      data: {
        brands: brands.filter(Boolean).sort(),
        scentFamilies: scentFamilies.filter(Boolean),
        concentrations: concentrations.filter(Boolean),
        occasions: occasions.filter(Boolean),
        volumes: (volumes.filter(Boolean) as number[]).sort((a, b) => a - b),
        longevities: longevities.filter(Boolean),
        origins: origins.filter(Boolean).sort(),
        genders: ['male', 'female', 'unisex'],
        sortOptions: [
          { value: 'newest',     label: 'Mới nhất' },
          { value: 'price_asc',  label: 'Giá tăng dần' },
          { value: 'price_desc', label: 'Giá giảm dần' },
          { value: 'rating',     label: 'Đánh giá cao nhất' },
        ],
        engineUsed: this.esClient.available ? 'elasticsearch' : 'mongodb',
      },
    };
  }

  // ─── Index sync helpers (called by ProductsService) ──────────────────────

  async indexProduct(product: any) {
    await this.esClient.indexProduct(product);
  }

  async removeProduct(id: string) {
    await this.esClient.removeProduct(id);
  }

  /** Bulk reindex all active products */
  async reindexAll() {
    if (!this.esClient.available) {
      return { message: 'Elasticsearch không khả dụng — đang dùng MongoDB search', indexed: 0 };
    }
    const products = await this.productModel.find({ isDeleted: false });
    const count = await this.esClient.bulkIndex(products);
    return { message: `Đã index ${count} sản phẩm vào Elasticsearch`, indexed: count };
  }

  // ─── Private: MongoDB search fallback ────────────────────────────────────

  private async mongoSearch(query: any, page: number, limit: number) {
    const skip = (page - 1) * limit;
    const filter: any = { isDeleted: false, status: 'active', 'channels.website': { $ne: false } };

    if (query.q) {
      const safeQ = escapeRegex(query.q);
      filter.$or = [
        { name: new RegExp(safeQ, 'i') },
        { brand: new RegExp(safeQ, 'i') },
        { description: new RegExp(safeQ, 'i') },
        { 'attributes.topNotes': new RegExp(safeQ, 'i') },
        { 'attributes.middleNotes': new RegExp(safeQ, 'i') },
        { 'attributes.baseNotes': new RegExp(safeQ, 'i') },
      ];
    }
    if (query.brand) filter.brand = new RegExp(escapeRegex(query.brand), 'i');
    if (query.scentFamily) filter['attributes.scentFamily'] = query.scentFamily;
    if (query.concentration) filter['attributes.concentration'] = query.concentration;
    if (query.gender) filter['attributes.gender'] = query.gender;
    if (query.season) filter['attributes.season'] = { $in: [query.season] };
    if (query.occasion) filter['attributes.occasion'] = { $in: [query.occasion] };
    if (query.longevity) filter['attributes.longevity'] = query.longevity;
    if (query.origin) filter['attributes.origin'] = new RegExp(escapeRegex(query.origin), 'i');
    if (query.volume) filter['attributes.volume'] = { $in: [Number(query.volume)] };
    if (query.minPrice || query.maxPrice) {
      filter['pricing.retailPrice'] = {};
      if (query.minPrice) filter['pricing.retailPrice'].$gte = Number(query.minPrice);
      if (query.maxPrice) filter['pricing.retailPrice'].$lte = Number(query.maxPrice);
    }

    let sort: any = { createdAt: -1 };
    if (query.sortBy === 'price_asc')  sort = { 'pricing.retailPrice': 1 };
    else if (query.sortBy === 'price_desc') sort = { 'pricing.retailPrice': -1 };
    else if (query.sortBy === 'rating')     sort = { 'ratings.average': -1 };
    else if (query.sortBy === 'newest')     sort = { createdAt: -1 };

    const [items, total] = await Promise.all([
      this.productModel.find(filter).sort(sort).skip(skip).limit(limit)
        .select('name slug sku brand images pricing ratings inventory.availableStock attributes.gender attributes.concentration attributes.scentFamily status'),
      this.productModel.countDocuments(filter),
    ]);

    return { data: { items, total, page, limit, ...getPaginationMeta(total, page, limit) } };
  }
}
