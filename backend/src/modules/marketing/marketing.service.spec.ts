import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { BadRequestException } from '@nestjs/common';
import { MarketingService } from './marketing.service';
import { Coupon } from './schemas/coupon.schema';

const mockCouponModel = () => ({
  findOne: jest.fn(),
  updateOne: jest.fn(),
  find: jest.fn(),
  countDocuments: jest.fn(),
  findById: jest.fn(),
  findByIdAndUpdate: jest.fn(),
  create: jest.fn(),
});

describe('MarketingService.validateCoupon', () => {
  let service: MarketingService;
  let couponModel: ReturnType<typeof mockCouponModel>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MarketingService,
        { provide: getModelToken(Coupon.name), useFactory: mockCouponModel },
      ],
    }).compile();

    service = module.get<MarketingService>(MarketingService);
    couponModel = module.get(getModelToken(Coupon.name));
  });

  it('should throw if coupon not found', async () => {
    couponModel.findOne.mockResolvedValue(null);
    await expect(service.validateCoupon('NOTEXIST', 100000)).rejects.toThrow(BadRequestException);
  });

  it('should throw if coupon not yet started', async () => {
    const future = new Date(Date.now() + 86400000);
    couponModel.findOne.mockResolvedValue({
      code: 'SALE10', isActive: true, startDate: future, endDate: null,
      usageLimit: 0, usedCount: 0, minOrderValue: 0, type: 'percent', value: 10, maxDiscount: 0,
    });
    await expect(service.validateCoupon('SALE10', 100000)).rejects.toThrow('chưa có hiệu lực');
  });

  it('should throw if coupon expired', async () => {
    const past = new Date(Date.now() - 86400000);
    couponModel.findOne.mockResolvedValue({
      code: 'SALE10', isActive: true, startDate: null, endDate: past,
      usageLimit: 0, usedCount: 0, minOrderValue: 0, type: 'percent', value: 10, maxDiscount: 0,
    });
    await expect(service.validateCoupon('SALE10', 100000)).rejects.toThrow('đã hết hạn');
  });

  it('should throw if usage limit exceeded', async () => {
    couponModel.findOne.mockResolvedValue({
      code: 'SALE10', isActive: true, startDate: null, endDate: null,
      usageLimit: 5, usedCount: 5, minOrderValue: 0, type: 'percent', value: 10, maxDiscount: 0,
    });
    await expect(service.validateCoupon('SALE10', 100000)).rejects.toThrow('hết lượt');
  });

  it('should throw if order below minimum value', async () => {
    couponModel.findOne.mockResolvedValue({
      code: 'SALE10', isActive: true, startDate: null, endDate: null,
      usageLimit: 0, usedCount: 0, minOrderValue: 500000, type: 'percent', value: 10, maxDiscount: 0,
    });
    await expect(service.validateCoupon('SALE10', 100000)).rejects.toThrow('tối thiểu');
  });

  it('should calculate percent discount correctly', async () => {
    couponModel.findOne.mockResolvedValue({
      code: 'SALE10', isActive: true, startDate: null, endDate: null,
      usageLimit: 0, usedCount: 0, minOrderValue: 0, type: 'percent', value: 10, maxDiscount: 0,
    });
    const result = await service.validateCoupon('SALE10', 200000);
    expect(result.data.discountAmount).toBe(20000);
    expect(result.data.type).toBe('percent');
    expect(result.data.freeShip).toBe(false);
  });

  it('should cap percent discount at maxDiscount', async () => {
    couponModel.findOne.mockResolvedValue({
      code: 'BIG50', isActive: true, startDate: null, endDate: null,
      usageLimit: 0, usedCount: 0, minOrderValue: 0, type: 'percent', value: 50, maxDiscount: 50000,
    });
    const result = await service.validateCoupon('BIG50', 200000);
    // 50% of 200000 = 100000, but capped at 50000
    expect(result.data.discountAmount).toBe(50000);
  });

  it('should calculate fixed discount correctly', async () => {
    couponModel.findOne.mockResolvedValue({
      code: 'FIXED30K', isActive: true, startDate: null, endDate: null,
      usageLimit: 0, usedCount: 0, minOrderValue: 0, type: 'fixed', value: 30000, maxDiscount: 0,
    });
    const result = await service.validateCoupon('FIXED30K', 100000);
    expect(result.data.discountAmount).toBe(30000);
  });

  it('should not allow fixed discount exceeding order total', async () => {
    couponModel.findOne.mockResolvedValue({
      code: 'FIXED30K', isActive: true, startDate: null, endDate: null,
      usageLimit: 0, usedCount: 0, minOrderValue: 0, type: 'fixed', value: 30000, maxDiscount: 0,
    });
    const result = await service.validateCoupon('FIXED30K', 20000);
    expect(result.data.discountAmount).toBe(20000); // capped at orderTotal
  });

  it('should return freeShip for free_ship coupon', async () => {
    couponModel.findOne.mockResolvedValue({
      code: 'FREESHIP', isActive: true, startDate: null, endDate: null,
      usageLimit: 0, usedCount: 0, minOrderValue: 0, type: 'free_ship', value: 0, maxDiscount: 0,
    });
    const result = await service.validateCoupon('FREESHIP', 100000);
    expect(result.data.freeShip).toBe(true);
    expect(result.data.discountAmount).toBe(0);
  });

  it('useCoupon should increment usedCount', async () => {
    couponModel.updateOne.mockResolvedValue({ modifiedCount: 1 });
    await service.useCoupon('SALE10');
    expect(couponModel.updateOne).toHaveBeenCalledWith(
      { code: 'SALE10' },
      { $inc: { usedCount: 1 } },
    );
  });
});
