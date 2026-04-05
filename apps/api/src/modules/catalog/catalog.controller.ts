import { Controller, Get, Post, Body, Patch, Param, UseGuards } from '@nestjs/common';
import { CatalogService } from './catalog.service';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';
import { CreateCatalogItemDto, UpdateCatalogItemDto } from './dto/catalog-item.dto';
import { CreateTemplateDto, UpdateTemplateDto } from './dto/template.dto';
import { AuthGuard } from '@nestjs/passport';
import { Roles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';

@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  // ============================================================
  // Categories
  // ============================================================
  @Get('categories')
  findAllCategories() {
    return this.catalogService.findAllCategories();
  }

  @Post('categories')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('ADMIN')
  createCategory(@Body() createCategoryDto: CreateCategoryDto) {
    return this.catalogService.createCategory(createCategoryDto);
  }

  @Patch('categories/:id')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('ADMIN')
  updateCategory(@Param('id') id: string, @Body() updateCategoryDto: UpdateCategoryDto) {
    return this.catalogService.updateCategory(id, updateCategoryDto);
  }

  // ============================================================
  // Catalog Items
  // ============================================================
  @Get('items')
  findAllCatalogItems() {
    return this.catalogService.findAllCatalogItems();
  }

  @Get('items/:id')
  findCatalogItemById(@Param('id') id: string) {
    return this.catalogService.findCatalogItemById(id);
  }

  @Post('items')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('ADMIN')
  createCatalogItem(@Body() createCatalogItemDto: CreateCatalogItemDto) {
    return this.catalogService.createCatalogItem(createCatalogItemDto);
  }

  @Patch('items/:id')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('ADMIN')
  updateCatalogItem(@Param('id') id: string, @Body() updateCatalogItemDto: UpdateCatalogItemDto) {
    return this.catalogService.updateCatalogItem(id, updateCatalogItemDto);
  }

  // ============================================================
  // Templates
  // ============================================================
  @Get('templates')
  findAllTemplates() {
    return this.catalogService.findAllTemplates();
  }

  @Get('templates/:id')
  findTemplateById(@Param('id') id: string) {
    return this.catalogService.findTemplateById(id);
  }

  @Post('templates')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('ADMIN')
  createTemplate(@Body() createTemplateDto: CreateTemplateDto) {
    return this.catalogService.createTemplate(createTemplateDto);
  }

  @Patch('templates/:id')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('ADMIN')
  updateTemplate(@Param('id') id: string, @Body() updateTemplateDto: UpdateTemplateDto) {
    return this.catalogService.updateTemplate(id, updateTemplateDto);
  }
}
