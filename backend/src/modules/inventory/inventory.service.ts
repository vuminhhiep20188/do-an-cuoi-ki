import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Product, ProductDocument } from '../products/schemas/product.schema';
import { getPaginationOptions, getPaginationMeta } from '../../common/utils/pagination';

@Injectable()
export class InventoryService {
  constructor(@InjectModel(Product.name) private productModel: Model<ProductDocument>) {}

  async getOverview(query: any) {
    const { page, limit, skip } = getPaginationOptions(query);
    const filter: any = { isDeleted: false };

    if (query.keyword) {
      filter.$or = [
        { name: new RegExp(query.keyword, 'i') },
        { sku: new RegExp(query.keyword, 'i') },
        { brand: new RegExp(query.keyword, 'i') },
      ];
    }

    const [items, total] = await Promise.all([
      this.productModel
        .find(filter)
        .select('name sku inventory brand status')
        .sort({ 'inventory.availableStock': 1 }) // Hết hàng / sắp hết lên đầu
        .skip(skip)
        .limit(limit),
      this.productModel.countDocuments(filter),
    ]);
    return { items, total, meta: getPaginationMeta(total, page, limit) };
  }

  async getProductInventory(productId: string) {
    const product = await this.productModel.findById(productId).select('name sku inventory');
    if (!product) throw new NotFoundException('Sản phẩm không tồn tại');
    return product;
  }

  async getLowStock() {
    const products = await this.productModel.find({
      isDeleted: false,
      status: 'active',
      $expr: { $lte: ['$inventory.availableStock', '$inventory.lowStockAlert'] },
    }).select('name sku inventory brand');
    return products;
  }

  async adjust(productId: string, quantity: number, note: string, userId: string) {
    const product = await this.productModel.findById(productId);
    if (!product) throw new NotFoundException('Sản phẩm không tồn tại');

    await this.productModel.findByIdAndUpdate(productId, {
      $inc: {
        'inventory.totalStock': quantity,
        'inventory.availableStock': quantity,
      },
    });

    return { message: `Đã điều chỉnh tồn kho: ${quantity > 0 ? '+' : ''}${quantity}` };
  }
}
