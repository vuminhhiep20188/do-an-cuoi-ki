import { Injectable, NotFoundException, ConflictException, Optional } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Product, ProductDocument } from './schemas/product.schema';
import { SearchService } from '../search/search.service';
import { getPaginationOptions, getPaginationMeta } from '../../common/utils/pagination';
import slugify from 'slugify';

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

@Injectable()
export class ProductsService {
  constructor(
    @InjectModel(Product.name) private productModel: Model<ProductDocument>,
    @Optional() private readonly searchService: SearchService,
  ) {}

  async findAll(query: any) {
    const { page, limit, skip, sort } = getPaginationOptions(query);
    const filter: any = { isDeleted: false };

    if (query.status) {
      const statuses = (query.status as string).split(',').map((s) => s.trim());
      filter.status = statuses.length > 1 ? { $in: statuses } : statuses[0];
    } else {
      filter.status = 'active';
    }

    if (query.category) filter.categoryId = query.category;
    if (query.brand) filter.brand = new RegExp(query.brand, 'i');
    if (query.gender) filter['attributes.gender'] = query.gender;
    if (query.concentration) filter['attributes.concentration'] = query.concentration;
    if (query.scentFamily) filter['attributes.scentFamily'] = new RegExp(query.scentFamily, 'i');

    if (query.minPrice || query.maxPrice) {
      filter['pricing.retailPrice'] = {};
      if (query.minPrice) filter['pricing.retailPrice'].$gte = Number(query.minPrice);
      if (query.maxPrice) filter['pricing.retailPrice'].$lte = Number(query.maxPrice);
    }

    if (query.keyword) {
      const safe = escapeRegex(query.keyword);
      filter.$or = [
        { name: new RegExp(safe, 'i') },
        { brand: new RegExp(safe, 'i') },
        { tags: new RegExp(safe, 'i') },
      ];
    }

    const [items, total] = await Promise.all([
      this.productModel.find(filter).sort(sort as any).skip(skip).limit(limit).populate('categoryId', 'name slug'),
      this.productModel.countDocuments(filter),
    ]);

    return { items, total, meta: getPaginationMeta(total, page, limit) };
  }

  async findBySlug(slug: string) {
    const product = await this.productModel
      .findOne({ slug, isDeleted: false })
      .populate('categoryId', 'name slug');
    if (!product) throw new NotFoundException('Không tìm thấy sản phẩm');
    return product;
  }

  async findById(id: string) {
    const product = await this.productModel.findById(id).populate('categoryId', 'name slug');
    if (!product || product.isDeleted) throw new NotFoundException('Không tìm thấy sản phẩm');
    return product;
  }

  async findByBarcode(barcode: string) {
    const product = await this.productModel.findOne({ barcode, isDeleted: false });
    if (!product) throw new NotFoundException('Không tìm thấy sản phẩm theo barcode');
    return product;
  }

  async create(dto: any, userId: string) {
    const slug = slugify(dto.name, { lower: true, locale: 'vi' });
    const sku = dto.sku || `SKU-${Date.now()}`;

    const existing = await this.productModel.findOne({ $or: [{ slug }, { sku }] });
    if (existing) throw new ConflictException('Slug hoặc SKU đã tồn tại');

    const totalStock = dto.inventory?.totalStock ?? 0;
    const payload = {
      ...dto,
      slug,
      sku,
      createdBy: userId,
      inventory: {
        ...dto.inventory,
        totalStock,
        availableStock: totalStock,
        reservedStock: 0,
        lowStockAlert: dto.inventory?.lowStockAlert ?? 10,
      },
    };

    const product = await this.productModel.create(payload);
    this.searchService?.indexProduct(product).catch(() => {});
    return product;
  }

  async update(id: string, dto: any) {
    if (dto.name) {
      dto.slug = slugify(dto.name, { lower: true, locale: 'vi' });
    }

    const { inventory, attributes, pricing, ...rest } = dto;
    const flatUpdate: Record<string, any> = { ...rest };

    if (inventory) {
      if (inventory.totalStock !== undefined) flatUpdate['inventory.totalStock'] = inventory.totalStock;
      if (inventory.lowStockAlert !== undefined) flatUpdate['inventory.lowStockAlert'] = inventory.lowStockAlert;
      if (inventory.warehouseLocation !== undefined) flatUpdate['inventory.warehouseLocation'] = inventory.warehouseLocation;
    }

    if (attributes) {
      Object.entries(attributes).forEach(([k, v]) => {
        flatUpdate[`attributes.${k}`] = v;
      });
    }

    if (pricing) {
      Object.entries(pricing).forEach(([k, v]) => {
        flatUpdate[`pricing.${k}`] = v;
      });
    }

    const product = await this.productModel.findByIdAndUpdate(
      id,
      { $set: flatUpdate },
      { new: true },
    );
    if (!product) throw new NotFoundException('Không tìm thấy sản phẩm');
    this.searchService?.indexProduct(product).catch(() => {});
    return product;
  }

  async softDelete(id: string) {
    const product = await this.productModel.findByIdAndUpdate(
      id,
      { isDeleted: true, status: 'discontinued' },
      { new: true },
    );
    if (!product) throw new NotFoundException('Không tìm thấy sản phẩm');
    this.searchService?.removeProduct(id).catch(() => {});
    return { message: 'Đã xóa sản phẩm' };
  }

  async updateChannels(id: string, channels: any) {
    const product = await this.productModel.findByIdAndUpdate(id, { channels }, { new: true });
    if (!product) throw new NotFoundException('Không tìm thấy sản phẩm');
    this.searchService?.indexProduct(product).catch(() => {});
    return product;
  }
}
