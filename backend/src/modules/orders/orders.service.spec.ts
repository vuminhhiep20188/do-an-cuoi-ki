import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { OrdersService } from './orders.service';
import { Order } from './schemas/order.schema';
import { Product } from '../products/schemas/product.schema';
import { Return } from '../returns/schemas/return.schema';

// ── Helpers ──────────────────────────────────────────────────────────────────

const mockProduct = (overrides: any = {}) => ({
  _id: 'prod1',
  name: 'Chanel No.5',
  inventory: { availableStock: 10 },
  ...overrides,
});

const mockOrder = (overrides: any = {}) => {
  const doc: any = {
    _id: 'order1',
    orderCode: 'ORD-123456-ABCD',
    status: 'pending',
    customerId: 'user1',
    items: [{ productId: 'prod1', quantity: 2, price: 100000, subtotal: 200000, productName: 'Chanel No.5', sku: 'SKU-01' }],
    pricing: { subtotal: 200000, shippingFee: 30000, discountAmount: 0, total: 230000 },
    payment: { method: 'cod', status: 'pending' },
    statusHistory: [],
    customerInfo: { email: 'test@test.com', phone: '0901234567', name: 'Test' },
    save: jest.fn().mockResolvedValue(undefined),
    toObject: jest.fn().mockReturnThis(),
    ...overrides,
  };
  return doc;
};

const makeProductModel = (product: any) => ({
  findById: jest.fn().mockResolvedValue(product),
  findByIdAndUpdate: jest.fn().mockResolvedValue(product),
});

const makeOrderModel = (order: any) => {
  const fn: any = jest.fn().mockReturnValue(order);
  fn.findById = jest.fn().mockResolvedValue(order);
  fn.find = jest.fn().mockReturnValue({ sort: jest.fn().mockReturnThis(), skip: jest.fn().mockReturnThis(), limit: jest.fn().mockReturnThis(), populate: jest.fn().mockReturnThis(), then: jest.fn() });
  fn.countDocuments = jest.fn().mockResolvedValue(0);
  fn.create = jest.fn().mockResolvedValue(order);
  return fn;
};

const makeReturnModel = () => ({
  find: jest.fn().mockReturnValue({ select: jest.fn().mockReturnThis(), lean: jest.fn().mockResolvedValue([]) }),
});

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('OrdersService', () => {
  let service: OrdersService;
  let productModel: ReturnType<typeof makeProductModel>;
  let orderModelFns: any;

  const buildModule = async (product: any, order: any) => {
    productModel = makeProductModel(product);
    orderModelFns = makeOrderModel(order);
    const returnModelFns = makeReturnModel();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrdersService,
        { provide: getModelToken(Order.name), useValue: orderModelFns },
        { provide: getModelToken(Product.name), useValue: productModel },
        { provide: getModelToken(Return.name), useValue: returnModelFns },
      ],
    }).compile();

    service = module.get<OrdersService>(OrdersService);
  };

  describe('create', () => {
    it('should throw if product not found', async () => {
      await buildModule(null, null);
      const dto = { items: [{ productId: 'prod1', quantity: 1, price: 100000 }] };
      await expect(service.create(dto, 'user1')).rejects.toThrow(BadRequestException);
    });

    it('should throw if insufficient stock', async () => {
      await buildModule(mockProduct({ inventory: { availableStock: 1 } }), null);
      const dto = { items: [{ productId: 'prod1', quantity: 5, price: 100000 }] };
      await expect(service.create(dto, 'user1')).rejects.toThrow('không đủ hàng');
    });

    it('should create order and deduct stock', async () => {
      const product = mockProduct();
      const order = mockOrder();
      await buildModule(product, order);

      const dto = {
        items: [{ productId: 'prod1', quantity: 2, price: 100000, productName: 'Chanel', sku: 'SKU1' }],
        customerInfo: { name: 'Test', email: 'a@a.com', phone: '09xx' },
        shippingAddress: { street: '1 Main St', ward: 'W1', district: 'D1', province: 'HCM' },
        paymentMethod: 'cod',
      };

      const result = await service.create(dto, 'user1');
      expect(result).toBeDefined();
      expect(productModel.findByIdAndUpdate).toHaveBeenCalledWith('prod1', {
        $inc: { 'inventory.availableStock': -2, 'inventory.reservedStock': 2 },
      });
    });

    it('should calculate pricing correctly (subtotal + shippingFee - discount)', async () => {
      const product = mockProduct();
      let capturedData: any = null;
      const orderModelCapture: any = jest.fn();
      orderModelCapture.create = jest.fn().mockImplementation((data) => {
        capturedData = data;
        return Promise.resolve(mockOrder({ pricing: data.pricing }));
      });
      orderModelCapture.findById = jest.fn();
      orderModelCapture.countDocuments = jest.fn();

      const returnModelFns = makeReturnModel();
      const module = await Test.createTestingModule({
        providers: [
          OrdersService,
          { provide: getModelToken(Order.name), useValue: orderModelCapture },
          { provide: getModelToken(Product.name), useValue: makeProductModel(product) },
          { provide: getModelToken(Return.name), useValue: returnModelFns },
        ],
      }).compile();

      service = module.get<OrdersService>(OrdersService);

      const dto = {
        items: [{ productId: 'prod1', quantity: 2, price: 100000, productName: 'P', sku: 'S' }],
        shippingFee: 30000,
        discountAmount: 20000,
      };
      await service.create(dto, 'user1');
      expect(capturedData.pricing.subtotal).toBe(200000);
      expect(capturedData.pricing.total).toBe(210000); // 200000 + 30000 - 20000
    });
  });

  describe('updateStatus', () => {
    it('should throw if order not found', async () => {
      const orderModelFns2: any = { findById: jest.fn().mockResolvedValue(null) };
      const module = await Test.createTestingModule({
        providers: [
          OrdersService,
          { provide: getModelToken(Order.name), useValue: orderModelFns2 },
          { provide: getModelToken(Product.name), useValue: makeProductModel(null) },
          { provide: getModelToken(Return.name), useValue: makeReturnModel() },
        ],
      }).compile();
      service = module.get<OrdersService>(OrdersService);
      await expect(service.updateStatus('bad-id', 'confirmed', '', 'staff1')).rejects.toThrow(NotFoundException);
    });

    it('should throw on invalid status transition', async () => {
      const order = mockOrder({ status: 'completed' });
      await buildModule(mockProduct(), order);
      await expect(service.updateStatus('order1', 'packing', '', 'staff1')).rejects.toThrow(BadRequestException);
    });

    it('should restore stock when cancelled', async () => {
      const order = mockOrder({ status: 'pending' });
      await buildModule(mockProduct(), order);

      await service.updateStatus('order1', 'cancelled', 'test cancel', 'staff1');

      expect(productModel.findByIdAndUpdate).toHaveBeenCalledWith('prod1', {
        $inc: { 'inventory.availableStock': 2, 'inventory.reservedStock': -2 },
      });
    });

    it('should finalize stock and mark payment when completed', async () => {
      const order = mockOrder({ status: 'shipping' });
      await buildModule(mockProduct(), order);

      await service.updateStatus('order1', 'completed', '', 'staff1');

      expect(productModel.findByIdAndUpdate).toHaveBeenCalledWith('prod1', {
        $inc: { 'inventory.totalStock': -2, 'inventory.reservedStock': -2 },
      });
      expect(order.payment.status).toBe('paid');
    });

    it('should follow valid transition: pending → confirmed', async () => {
      const order = mockOrder({ status: 'pending' });
      await buildModule(mockProduct(), order);

      await service.updateStatus('order1', 'confirmed', 'ok', 'staff1');
      expect(order.status).toBe('confirmed');
      expect(order.save).toHaveBeenCalled();
    });
  });

  describe('cancel (customer)', () => {
    it('should throw if order belongs to different customer', async () => {
      const order = mockOrder({ status: 'pending', customerId: { toString: () => 'other-user' } });
      await buildModule(mockProduct(), order);
      await expect(service.cancel('order1', 'user1', 'customer')).rejects.toThrow('quyền');
    });

    it('should throw if order is not cancellable', async () => {
      const order = mockOrder({ status: 'shipping', customerId: { toString: () => 'user1' } });
      await buildModule(mockProduct(), order);
      await expect(service.cancel('order1', 'user1', 'customer')).rejects.toThrow(BadRequestException);
    });
  });
});
