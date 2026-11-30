import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Query,
  StreamableFile,
} from '@nestjs/common';
import {
  type CategoryInput,
  type ProductInput,
  type ProductQuery,
  type ProductUpdate,
  categoryInputSchema,
  productInputSchema,
  productQuerySchema,
  productUpdateSchema,
} from '@ordely/contracts';
import { resourceId } from '../../infrastructure/resource-id.js';
import { ZodPipe } from '../../infrastructure/zod.pipe.js';
import { Requires } from '../identity/access.js';
import { CategoriesService } from './categories.service.js';
import { ProductsService } from './products.service.js';

@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Requires('sales.read')
  @Get()
  list(@Query(new ZodPipe(productQuerySchema)) query: ProductQuery) {
    return this.products.list(query);
  }

  // Antes de ':productId', para o caminho fixo não ser lido como identificador.
  @Requires('products.create')
  @Get('next-sku')
  nextSku() {
    return this.products.nextSku();
  }

  @Requires('sales.read')
  @Get(':productId')
  get(@Param('productId', resourceId) id: string) {
    return this.products.get(id);
  }

  @Requires('products.create')
  @Post()
  create(@Body(new ZodPipe(productInputSchema)) input: ProductInput) {
    return this.products.create(input);
  }

  @Requires('products.manage')
  @Patch(':productId')
  update(
    @Param('productId', resourceId) id: string,
    @Body(new ZodPipe(productUpdateSchema)) input: ProductUpdate,
  ) {
    return this.products.update(id, input);
  }

  @Requires('sales.read')
  @Get(':productId/photo')
  // O endereço leva a versão da foto: o navegador pode guardá-la, só para esta pessoa.
  @Header('Cache-Control', 'private, max-age=604800, immutable')
  async photo(@Param('productId', resourceId) id: string): Promise<StreamableFile> {
    const { contentType, data } = await this.products.photo(id);
    return new StreamableFile(data, { type: contentType });
  }

  @Requires('products.manage')
  @Put(':productId/photo')
  savePhoto(@Param('productId', resourceId) id: string, @Body() body: unknown) {
    return this.products.savePhoto(id, body);
  }

  @Requires('products.manage')
  @Delete(':productId/photo')
  removePhoto(@Param('productId', resourceId) id: string) {
    return this.products.removePhoto(id);
  }
}

@Controller('categories')
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Requires('sales.read')
  @Get()
  list() {
    return this.categories.list();
  }

  @Requires('products.create')
  @Post()
  create(@Body(new ZodPipe(categoryInputSchema)) input: CategoryInput) {
    return this.categories.create(input);
  }

  @Requires('products.manage')
  @Patch(':categoryId')
  rename(
    @Param('categoryId', resourceId) id: string,
    @Body(new ZodPipe(categoryInputSchema)) input: CategoryInput,
  ) {
    return this.categories.rename(id, input);
  }

  @Requires('products.manage')
  @Delete(':categoryId')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('categoryId', resourceId) id: string) {
    return this.categories.remove(id);
  }
}
