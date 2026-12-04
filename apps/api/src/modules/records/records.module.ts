import { Module } from '@nestjs/common';
import { RecordsController } from './records.controller.js';

/** Endereços curtos das fichas: número na loja em vez do id. */
@Module({ controllers: [RecordsController] })
export class RecordsModule {}
