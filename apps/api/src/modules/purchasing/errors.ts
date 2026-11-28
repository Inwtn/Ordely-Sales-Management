import { ConflictException } from '@nestjs/common';

const MESSAGES = {
  CYCLE_CLOSED: 'Esta lista está fechada e não muda mais.',
  ITEM_IN_OTHER_CYCLE: 'Um destes pedidos já está em outra lista aberta.',
  QUANTITY_BELOW_WRITTEN_OFF: 'A quantidade não pode ficar abaixo do que já teve baixa.',
  PURCHASE_WRITTEN_OFF: 'Esta compra teve baixa e não pode ser excluída.',
  IDEMPOTENCY_CONFLICT: 'Esta chave de repetição já foi usada em outra operação.',
  MOVE_ABOVE_ALLOCATED: 'Só dá para mover unidades compradas e ainda não entregues.',
  MOVE_ABOVE_PENDING: 'O pedido de destino não espera tantas unidades.',
  MOVE_OTHER_PRODUCT: 'As unidades só passam entre itens do mesmo produto.',
  NOTHING_TO_ALLOCATE: 'Não há pedido esperando este produto.',
  WRITE_OFF_ABOVE_SURPLUS: 'A baixa é maior que a sobra.',
} as const;

export const conflict = (code: keyof typeof MESSAGES) =>
  new ConflictException({ code, message: MESSAGES[code] });
