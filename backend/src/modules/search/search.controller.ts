import { Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles, Role } from '../../common/decorators/roles.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { SearchService } from './search.service';
import { ElasticsearchClientService } from './elasticsearch-client.service';

@ApiTags('Search - Tìm kiếm')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('search')
export class SearchController {
  constructor(
    private readonly service: SearchService,
    private readonly esClient: ElasticsearchClientService,
  ) {}

  @Public()
  @Get('products')
  @ApiOperation({ summary: 'Tìm kiếm sản phẩm [public] ?q=&brand=&gender=&concentration=&scentFamily=&minPrice=&maxPrice=&season=&occasion=&sortBy=&page=&limit=' })
  searchProducts(@Query() query: any) {
    return this.service.searchProducts(query);
  }

  @Public()
  @Get('suggest')
  @ApiOperation({ summary: 'Autocomplete gợi ý tìm kiếm [public] ?q=' })
  getSuggestions(@Query('q') q: string) {
    return this.service.getSuggestions(q);
  }

  @Public()
  @Get('filters')
  @ApiOperation({ summary: 'Lấy danh sách bộ lọc + engine đang dùng [public]' })
  getFilters() {
    return this.service.getFilters();
  }

  @Get('status')
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Trạng thái Elasticsearch [admin]' })
  getStatus() {
    return { available: this.esClient.available };
  }

  @Post('reindex')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Reindex tất cả sản phẩm vào Elasticsearch [admin]' })
  reindex() {
    return this.service.reindexAll();
  }
}
