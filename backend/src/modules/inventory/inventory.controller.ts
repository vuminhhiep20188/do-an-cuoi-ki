import { Controller, Get, Post, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { InventoryService } from './inventory.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles, Role } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('Inventory')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('inventory')
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Roles(Role.ADMIN, Role.MANAGER, Role.STAFF_WAREHOUSE)
  @Get()
  getOverview(@Query() query: any) {
    return this.inventoryService.getOverview(query);
  }

  @Roles(Role.ADMIN, Role.MANAGER, Role.STAFF_WAREHOUSE, Role.STAFF_SALES)
  @Get('low-stock')
  getLowStock() {
    return this.inventoryService.getLowStock();
  }

  @Roles(Role.ADMIN, Role.MANAGER, Role.STAFF_WAREHOUSE)
  @Get(':productId')
  getProductInventory(@Param('productId') productId: string) {
    return this.inventoryService.getProductInventory(productId);
  }

  @Roles(Role.ADMIN, Role.STAFF_WAREHOUSE)
  @Post('adjust')
  adjust(
    @Body() body: { productId: string; quantity: number; note?: string },
    @CurrentUser('_id') userId: string,
  ) {
    return this.inventoryService.adjust(body.productId, body.quantity, body.note || '', userId);
  }
}
