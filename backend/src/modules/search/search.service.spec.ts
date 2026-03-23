import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { SearchService } from './search.service';
import { ElasticsearchClientService } from './elasticsearch-client.service';
import { Product } from '../products/schemas/product.schema';

// ── Mock ES client ─────────────────────────────────────────────────────────

const mockEsClient = (available: boolean, searchResult: any = null, suggestResult: any = null) => ({
  available,
  search: jest.fn().mockResolvedValue(searchResult),
  suggest: jest.fn().mockResolvedValue(suggestResult),
  indexProduct: jest.fn().mockResolvedValue(undefined),
  removeProduct: jest.fn().mockResolvedValue(undefined),
  bulkIndex: jest.fn().mockResolvedValue(5),
});

// ── Mock Product Model ─────────────────────────────────────────────────────

const makeProductModel = (docs: any[] = []) => {
  const query: any = {
    sort: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    select: jest.fn().mockResolvedValue(docs),
    find: jest.fn().mockReturnThis(),
  };
  const model: any = jest.fn();
  model.find = jest.fn().mockReturnValue(query);
  model.countDocuments = jest.fn().mockResolvedValue(docs.length);
  model.distinct = jest.fn().mockResolvedValue([]);
  return { model, query };
};

// ── Tests ─────────────────────────────────────────────────────────────────

describe('SearchService', () => {
  let service: SearchService;

  const buildModule = async (esClient: any, productDocs: any[] = []) => {
    const { model } = makeProductModel(productDocs);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SearchService,
        { provide: ElasticsearchClientService, useValue: esClient },
        { provide: getModelToken(Product.name), useValue: model },
      ],
    }).compile();
    service = module.get<SearchService>(SearchService);
    return { productModel: model };
  };

  describe('searchProducts — ES available', () => {
    it('should return ES results mapped to MongoDB docs', async () => {
      const esResult = { ids: ['id1', 'id2'], total: 2 };
      const docs = [{ _id: { toString: () => 'id1' } }, { _id: { toString: () => 'id2' } }];
      const esClient = mockEsClient(true, esResult);
      const { productModel } = await buildModule(esClient, docs);

      // Mock .find().select() to return the docs
      productModel.find.mockReturnValue({ select: jest.fn().mockResolvedValue(docs) });

      const result = await service.searchProducts({ q: 'chanel' });
      expect(esClient.search).toHaveBeenCalled();
      expect(result.data.total).toBe(2);
      expect(result.data.items).toHaveLength(2);
    });

    it('should return empty array when ES finds no results', async () => {
      const esResult = { ids: [], total: 0 };
      const esClient = mockEsClient(true, esResult);
      await buildModule(esClient, []);

      const result = await service.searchProducts({ q: 'xyz' });
      expect(result.data.items).toHaveLength(0);
      expect(result.data.total).toBe(0);
    });

    it('should fall back to MongoDB when ES returns null', async () => {
      const esClient = mockEsClient(true, null); // null → triggers fallback
      const { productModel } = await buildModule(esClient, []);

      await service.searchProducts({ q: 'chanel' });
      expect(productModel.find).toHaveBeenCalled();
    });
  });

  describe('searchProducts — ES unavailable', () => {
    it('should use MongoDB fallback when ES is unavailable', async () => {
      const esClient = mockEsClient(false);
      const { productModel } = await buildModule(esClient, []);

      await service.searchProducts({ q: 'chanel' });
      expect(esClient.search).not.toHaveBeenCalled();
      expect(productModel.find).toHaveBeenCalled();
    });

    it('should apply brand filter in MongoDB fallback', async () => {
      const esClient = mockEsClient(false);
      const { productModel } = await buildModule(esClient, []);
      const queryChain = { sort: jest.fn().mockReturnThis(), skip: jest.fn().mockReturnThis(), limit: jest.fn().mockReturnThis(), select: jest.fn().mockResolvedValue([]) };
      productModel.find.mockReturnValue(queryChain);

      await service.searchProducts({ brand: 'Dior' });
      const filterArg = productModel.find.mock.calls[0][0];
      expect(filterArg.brand).toBeDefined();
    });

    it('should sort by price_asc when sortBy param given', async () => {
      const esClient = mockEsClient(false);
      const { productModel } = await buildModule(esClient, []);
      const queryChain = { sort: jest.fn().mockReturnThis(), skip: jest.fn().mockReturnThis(), limit: jest.fn().mockReturnThis(), select: jest.fn().mockResolvedValue([]) };
      productModel.find.mockReturnValue(queryChain);

      await service.searchProducts({ sortBy: 'price_asc' });
      expect(queryChain.sort).toHaveBeenCalledWith({ 'pricing.retailPrice': 1 });
    });
  });

  describe('getSuggestions', () => {
    it('should return empty when query too short', async () => {
      const esClient = mockEsClient(true);
      await buildModule(esClient);
      const result = await service.getSuggestions('a');
      expect(result.data).toHaveLength(0);
      expect(esClient.suggest).not.toHaveBeenCalled();
    });

    it('should use ES suggest when available', async () => {
      const suggestions = ['Chanel No.5', 'Chanel Coco'];
      const esClient = mockEsClient(true, null, suggestions);
      await buildModule(esClient);

      const result = await service.getSuggestions('chanel');
      expect(esClient.suggest).toHaveBeenCalledWith('chanel');
      expect(result.data).toEqual(suggestions);
    });

    it('should fall back to MongoDB for suggestions when ES unavailable', async () => {
      const esClient = mockEsClient(false);
      const { productModel } = await buildModule(esClient);
      productModel.find.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        limit: jest.fn().mockResolvedValue([
          { name: 'Chanel No.5', brand: 'Chanel' },
        ]),
      });

      const result = await service.getSuggestions('chanel');
      expect(esClient.suggest).not.toHaveBeenCalled();
      expect(result.data.length).toBeGreaterThan(0);
    });
  });

  describe('getFilters', () => {
    it('should include engineUsed: elasticsearch when ES available', async () => {
      const esClient = mockEsClient(true);
      const { productModel } = await buildModule(esClient);
      productModel.distinct.mockResolvedValue([]);

      const result = await service.getFilters();
      expect(result.data.engineUsed).toBe('elasticsearch');
    });

    it('should include engineUsed: mongodb when ES unavailable', async () => {
      const esClient = mockEsClient(false);
      const { productModel } = await buildModule(esClient);
      productModel.distinct.mockResolvedValue([]);

      const result = await service.getFilters();
      expect(result.data.engineUsed).toBe('mongodb');
    });
  });

  describe('reindexAll', () => {
    it('should return message when ES unavailable', async () => {
      const esClient = mockEsClient(false);
      await buildModule(esClient);
      const result = await service.reindexAll();
      expect(result.indexed).toBe(0);
      expect(result.message).toContain('MongoDB');
    });

    it('should bulk index all products when ES available', async () => {
      const esClient = mockEsClient(true);
      const { productModel } = await buildModule(esClient);
      productModel.find.mockResolvedValue([{}, {}, {}]);

      const result = await service.reindexAll();
      expect(esClient.bulkIndex).toHaveBeenCalled();
      expect(result.indexed).toBe(5); // mocked return value
    });
  });
});
