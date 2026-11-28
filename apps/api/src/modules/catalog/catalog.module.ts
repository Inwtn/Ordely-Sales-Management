import { Module } from '@nestjs/common';
import { CategoriesController, ProductsController } from './catalog.controllers.js';
import { CategoriesService } from './categories.service.js';
import { ProductsService } from './products.service.js';

@Module({
  controllers: [ProductsController, CategoriesController],
  providers: [ProductsService, CategoriesService],
})
export class CatalogModule {}
