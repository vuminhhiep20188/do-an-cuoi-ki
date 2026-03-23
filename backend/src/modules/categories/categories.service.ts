import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Category, CategoryDocument } from './schemas/category.schema';
import slugify from 'slugify';

@Injectable()
export class CategoriesService {
  constructor(@InjectModel(Category.name) private categoryModel: Model<CategoryDocument>) {}

  async findAll() {
    return this.categoryModel.find({ isActive: true }).sort({ sortOrder: 1, createdAt: 1 });
  }

  async findTree() {
    const all = await this.categoryModel.find({ isActive: true }).sort({ sortOrder: 1 });
    const roots = all.filter((c) => !c.parentId);
    const map = (parent: any) => ({
      ...parent.toObject(),
      children: all
        .filter((c) => c.parentId?.toString() === parent._id.toString())
        .map(map),
    });
    return roots.map(map);
  }

  async findById(id: string) {
    const cat = await this.categoryModel.findById(id);
    if (!cat) throw new NotFoundException('Không tìm thấy danh mục');
    return cat;
  }

  async create(dto: any) {
    const slug = slugify(dto.name, { lower: true, locale: 'vi' });
    const existing = await this.categoryModel.findOne({ slug });
    if (existing) throw new ConflictException('Slug đã tồn tại');
    return this.categoryModel.create({ ...dto, slug });
  }

  async update(id: string, dto: any) {
    if (dto.name) {
      dto.slug = slugify(dto.name, { lower: true, locale: 'vi' });
    }
    const cat = await this.categoryModel.findByIdAndUpdate(id, dto, { new: true });
    if (!cat) throw new NotFoundException('Không tìm thấy danh mục');
    return cat;
  }

  async remove(id: string) {
    const cat = await this.categoryModel.findByIdAndUpdate(id, { isActive: false }, { new: true });
    if (!cat) throw new NotFoundException('Không tìm thấy danh mục');
    return { message: 'Đã xóa danh mục' };
  }
}
