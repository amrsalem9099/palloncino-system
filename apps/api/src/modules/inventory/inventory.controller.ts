import { Controller, Get, Post, Body, Patch, Param, UseGuards, Query, Request } from '@nestjs/common';
import { InventoryService } from './inventory.service';
import { 
  CreateInventoryItemDto, 
  UpdateInventoryItemDto, 
  AddStockDto, 
  ReserveStockDto, 
  ActionStockDto 
} from './dto/inventory.dto';
import { AuthGuard } from '@nestjs/passport';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthUser } from '../auth/interfaces/auth.interface';

@Controller('inventory')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  // ============================================================
  // Basic CRUD for Inventory Items
  // ============================================================

  @Post('items')
  @Roles('ADMIN') // Only ADMIN can create main inventory catalog items
  createItem(@Body() createInventoryItemDto: CreateInventoryItemDto) {
    return this.inventoryService.createItem(createInventoryItemDto);
  }

  @Get('items')
  @Roles('ADMIN', 'EMPLOYEE')
  findAllItems(@Query('branchId') branchId?: string) {
    return this.inventoryService.findAllItems(branchId);
  }

  @Get('items/:id')
  @Roles('ADMIN', 'EMPLOYEE')
  findItemById(@Param('id') id: string) {
    return this.inventoryService.findItemById(id);
  }

  @Patch('items/:id')
  @Roles('ADMIN')
  updateItem(@Param('id') id: string, @Body() updateInventoryItemDto: UpdateInventoryItemDto) {
    return this.inventoryService.updateItem(id, updateInventoryItemDto);
  }

  // ============================================================
  // Stock Operations (Movements & Adjustments)
  // ============================================================

  @Post('items/:id/add-stock')
  @Roles('ADMIN', 'EMPLOYEE')
  addStock(@Param('id') id: string, @Body() dto: AddStockDto, @Request() req) {
    const user = req.user as AuthUser;
    return this.inventoryService.addStock(id, dto, user);
  }

  @Post('items/:id/reduce-stock')
  @Roles('ADMIN', 'EMPLOYEE')
  reduceStock(@Param('id') id: string, @Body() dto: ActionStockDto, @Request() req) {
    const user = req.user as AuthUser;
    return this.inventoryService.reduceStock(id, dto, user);
  }

  // ============================================================
  // Reservation System Endpoints
  // ============================================================

  @Post('items/:id/reserve')
  @Roles('ADMIN', 'EMPLOYEE')
  reserveStock(@Param('id') id: string, @Body() dto: ReserveStockDto, @Request() req) {
    const user = req.user as AuthUser;
    return this.inventoryService.reserveStock(id, dto, user);
  }

  @Post('items/:id/confirm-reservation')
  @Roles('ADMIN', 'EMPLOYEE')
  confirmReservation(@Param('id') id: string, @Body() dto: ActionStockDto, @Request() req) {
    const user = req.user as AuthUser;
    return this.inventoryService.confirmReservation(id, dto, user);
  }

  @Post('items/:id/release-reservation')
  @Roles('ADMIN', 'EMPLOYEE')
  releaseReservation(@Param('id') id: string, @Body() dto: ActionStockDto, @Request() req) {
    const user = req.user as AuthUser;
    return this.inventoryService.releaseReservation(id, dto, user);
  }
}
