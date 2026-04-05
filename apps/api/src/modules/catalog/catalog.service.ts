import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';
import { CreateCatalogItemDto, UpdateCatalogItemDto } from './dto/catalog-item.dto';
import { CreateTemplateDto, UpdateTemplateDto } from './dto/template.dto';

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  // ============================================================
  // Categories
  // ============================================================
  async createCategory(dto: CreateCategoryDto) {
    return this.prisma.category.create({ data: dto });
  }

  async findAllCategories() {
    return this.prisma.category.findMany({
      orderBy: { sortOrder: 'asc' },
    });
  }

  async updateCategory(id: string, dto: UpdateCategoryDto) {
    return this.prisma.category.update({
      where: { id },
      data: dto,
    });
  }

  // ============================================================
  // Catalog Items
  // ============================================================
  async createCatalogItem(dto: CreateCatalogItemDto) {
    return this.prisma.catalogItem.create({ data: dto });
  }

  async findAllCatalogItems() {
    return this.prisma.catalogItem.findMany({
      orderBy: { sortOrder: 'asc' },
      include: { category: true },
    });
  }

  async findCatalogItemById(id: string) {
    const item = await this.prisma.catalogItem.findUnique({
      where: { id },
      include: { category: true },
    });
    if (!item) throw new NotFoundException('العنصر غير موجود');
    return item;
  }

  async updateCatalogItem(id: string, dto: UpdateCatalogItemDto) {
    return this.prisma.catalogItem.update({
      where: { id },
      data: dto,
    });
  }

  // ============================================================
  // Templates
  // ============================================================
  async createTemplate(dto: CreateTemplateDto) {
    const { items, ...rest } = dto;
    return this.prisma.template.create({
      data: {
        ...rest,
        items: items
          ? {
              create: items.map((i) => ({
                catalogItemId: i.catalogItemId,
                quantity: i.quantity,
                notes: i.notes,
              })),
            }
          : undefined,
      },
      include: { items: { include: { catalogItem: true } } },
    });
  }

  async findAllTemplates() {
    return this.prisma.template.findMany({
      orderBy: { sortOrder: 'asc' },
      include: { items: { include: { catalogItem: true } } },
    });
  }

  async findTemplateById(id: string) {
    const template = await this.prisma.template.findUnique({
      where: { id },
      include: { items: { include: { catalogItem: true } } },
    });
    if (!template) throw new NotFoundException('القالب غير موجود');
    return template;
  }

  async updateTemplate(id: string, dto: UpdateTemplateDto) {
    const { items, ...rest } = dto;
    
    // We update basic details, and IF items is provided we might need to recreate them
    // For simplicity: delete existing, insert new ones
    if (items) {
      return this.prisma.$transaction(async (prisma) => {
        await prisma.templateItem.deleteMany({ where: { templateId: id } });
        return prisma.template.update({
          where: { id },
          data: {
            ...rest,
            items: {
              create: items.map((i) => ({
                catalogItemId: i.catalogItemId,
                quantity: i.quantity,
                notes: i.notes,
              })),
            },
          },
          include: { items: { include: { catalogItem: true } } },
        });
      });
    }

    return this.prisma.template.update({
      where: { id },
      data: rest,
      include: { items: { include: { catalogItem: true } } },
    });
  }
}
