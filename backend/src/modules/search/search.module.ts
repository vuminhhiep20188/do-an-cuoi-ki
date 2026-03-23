import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ConfigModule } from '@nestjs/config';
import { SearchController } from './search.controller';
import { SearchService } from './search.service';
import { ElasticsearchClientService } from './elasticsearch-client.service';
import { Product, ProductSchema } from '../products/schemas/product.schema';

@Module({
  imports: [
    ConfigModule,
    MongooseModule.forFeature([{ name: Product.name, schema: ProductSchema }]),
  ],
  controllers: [SearchController],
  providers: [ElasticsearchClientService, SearchService],
  exports: [SearchService, ElasticsearchClientService],
})
export class SearchModule {}
