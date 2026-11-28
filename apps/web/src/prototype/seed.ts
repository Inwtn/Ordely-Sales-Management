import { formatSku } from '@ordely/domain';
import type { Customer, Order, Product, PrototypeState } from './model';
import { reducer } from './reducer';
import { orderView } from './selectors';

/** Data fixa para o protótipo renderizar igual no servidor e no navegador. */
export const PROTOTYPE_NOW = new Date('2026-11-28T15:00:00Z');

// [nome, categoria, custo estimado em centavos de US$ (0 = sem estimativa), preço em centavos de R$]
const CATALOG: [string, string, number, number][] = [
  ['Fone JBL Tune 520BT preto', 'Áudio', 2900, 24900],
  ['Caixa de som JBL Flip 6', 'Áudio', 8500, 69900],
  ['Caixa de som JBL Go 4', 'Áudio', 3200, 27900],
  ['AirPods 4', 'Áudio', 10900, 99900],
  ['Fone Redmi Buds 6', 'Áudio', 1800, 16900],
  ['Soundbar Samsung B450', 'Áudio', 13500, 109900],
  ['iPhone 17 256 GB preto', 'Celulares', 79900, 579900],
  ['Redmi Note 14 256 GB', 'Celulares', 17500, 149900],
  ['Poco X7 Pro 512 GB', 'Celulares', 28500, 239900],
  ['Galaxy A56 256 GB', 'Celulares', 29900, 249900],
  ['Capa iPhone 17 transparente', 'Acessórios', 600, 7900],
  ['Película de vidro iPhone 17', 'Acessórios', 300, 4900],
  ['Carregador Apple 20 W', 'Acessórios', 1700, 15900],
  ['Cabo USB-C trançado 2 m', 'Acessórios', 500, 5900],
  ['Power bank Anker 20.000 mAh', 'Acessórios', 3900, 32900],
  ['AirTag pacote com 4', 'Acessórios', 8200, 64900],
  ['Apple Watch SE 3 40 mm', 'Wearables', 21900, 179900],
  ['Mi Band 10', 'Wearables', 3300, 29900],
  ['Garmin Forerunner 165', 'Wearables', 20500, 169900],
  ['SSD Kingston NV3 1 TB', 'Informática', 5800, 47900],
  ['Memória RAM 16 GB DDR5', 'Informática', 6200, 49900],
  ['Mouse Logitech MX Master 3S', 'Informática', 7900, 62900],
  ['Teclado Redragon Kumara', 'Informática', 2800, 23900],
  ['Monitor LG UltraGear 24"', 'Informática', 11900, 94900],
  ['Pen drive SanDisk 128 GB', 'Informática', 900, 8900],
  ['Roteador TP-Link Archer AX23', 'Informática', 3900, 31900],
  ['Controle DualSense branco', 'Games', 5900, 44900],
  ['Controle 8BitDo Ultimate 2C', 'Games', 2400, 21900],
  ['Nintendo Switch 2', 'Games', 46900, 379900],
  ['Perfume Lattafa Asad 100 ml', 'Perfumes', 2200, 21900],
  ['Perfume Lattafa Yara 100 ml', 'Perfumes', 2100, 20900],
  ['Perfume Armaf Club de Nuit 105 ml', 'Perfumes', 3100, 28900],
  ['Perfume Rasasi Hawas 100 ml', 'Perfumes', 3600, 31900],
  ['Perfume Dior Sauvage EDT 100 ml', 'Perfumes', 9800, 74900],
  ['Perfume Good Girl 80 ml', 'Perfumes', 10400, 79900],
  ['Creme Victoria’s Secret 236 ml', 'Perfumes', 1100, 11900],
  ['Camiseta Tommy básica M preta', 'Roupas', 1900, 18900],
  ['Polo Lacoste G azul-marinho', 'Roupas', 5200, 42900],
  ['Moletom Nike M cinza', 'Roupas', 0, 34900],
  ['Tênis Nike Revolution 8 nº 40', 'Roupas', 4900, 39900],
  ['Garrafa Stanley 1,2 L', 'Casa', 3400, 27900],
  ['Copo térmico Stanley 473 ml', 'Casa', 1900, 16900],
  ['Fritadeira Mondial 5 L', 'Casa', 0, 38900],
  ['Aspirador robô Xiaomi E10', 'Casa', 12900, 104900],
];

const CUSTOMER_NAMES = [
  'João Ferreira',
  'Maria Alves',
  'Pedro Nascimento',
  'Ana Beatriz Rocha',
  'Carlos Menezes',
  'Fernanda Lima',
  'Rafael Souza',
  'Juliana Prado',
  'Lucas Cardoso',
  'Patrícia Gomes',
  'Marcos Vinícius Teles',
  'Camila Duarte',
  'Bruno Sampaio',
  'Letícia Moraes',
];

const ORDER_COUNT = 28;
const FIRST_ORDER_NUMBER = 101;

function buildProducts(): Product[] {
  return CATALOG.map(([name, category, cost, price], index) => ({
    id: `product-${index}`,
    sku: formatSku('P', index + 1),
    name,
    category,
    estimatedCostUsdMinor: cost === 0 ? null : BigInt(cost),
    suggestedPriceMinor: BigInt(price),
  }));
}

function buildOrders(products: Product[], customers: Customer[]): Order[] {
  let cursor = 1;
  return Array.from({ length: ORDER_COUNT }, (_, index) => {
    // Os três primeiros reproduzem o exemplo de alocação do PRODUCT.md (2 + 1 + 3 unidades).
    const lines =
      index < 3
        ? [{ product: 0, quantity: [2, 1, 3][index] ?? 1 }]
        : Array.from({ length: 1 + (index % 3) }, (_, line) => {
            const product = 1 + ((cursor++ - 1) % (products.length - 1));
            return { product, quantity: 1 + ((index + line) % 4 === 0 ? 1 : 0) };
          });
    const confirmedAt = new Date(PROTOTYPE_NOW.getTime() - (ORDER_COUNT - index) * 9 * 3_600_000);
    const id = `order-${index}`;
    return {
      id,
      number: FIRST_ORDER_NUMBER + index,
      customerId: customers[index % customers.length]!.id,
      lifecycle: 'confirmed' as const,
      confirmedAt,
      items: lines.map((line, position) => {
        const product = products[line.product]!;
        return {
          id: `${id}-item-${position}`,
          productId: product.id,
          productName: product.name,
          unitPriceMinor: product.suggestedPriceMinor,
          quantity: line.quantity,
          deliveredQuantity: 0,
        };
      }),
      discountMinor: index % 9 === 4 ? 2000n : 0n,
      // Um pedido com previsão vencida alimenta a lista de atenção do painel.
      expectedDate: index === 1 ? '2026-11-24' : index % 4 === 0 ? '2026-12-12' : null,
      notes: '',
      payments: [],
      history: [{ at: confirmedAt, text: 'Pedido confirmado' }],
    };
  });
}

export function buildSeed(): PrototypeState {
  const products = buildProducts();
  const customers = CUSTOMER_NAMES.map((name, index) => ({ id: `customer-${index}`, name }));
  const orders = buildOrders(products, customers);

  let state: PrototypeState = {
    cycleName: 'Viagem 12/12',
    products,
    customers,
    orders,
    // Compra avulsa sem demanda: gera sobra para a criação de pedidos.
    purchases: [
      {
        id: 'purchase-leftover',
        productId: 'product-29',
        inCycle: false,
        quantity: 3,
        unitCostMinor: 2150n,
        currency: 'USD',
        exchangeRate: '5.38',
      },
    ],
    allocations: [],
    unavailableProductIds: ['product-28', 'product-34'],
    nextSkuNumber: products.length + 1,
    nextOrderNumber: FIRST_ORDER_NUMBER + ORDER_COUNT,
    nextId: 1,
  };

  // Compras já feitas, registradas pelo mesmo reducer: a alocação é consistente por construção.
  products.forEach((product, index) => {
    if (index === 0 || index === 29 || state.unavailableProductIds.includes(product.id)) return;
    const demanded = orders
      .flatMap((order) => order.items)
      .filter((item) => item.productId === product.id)
      .reduce((total, item) => total + item.quantity, 0);
    let quantity = 0;
    if (index % 3 === 1) quantity = demanded + (index === 13 ? 2 : 0);
    else if (index % 7 === 2) quantity = Math.max(0, demanded - 1);
    if (quantity === 0) return;
    state = reducer(state, {
      type: 'registerPurchase',
      productId: product.id,
      quantity,
      unitCostMinor: (product.estimatedCostUsdMinor ?? 3000n) + BigInt(((index % 5) - 2) * 50),
      currency: 'USD',
      exchangeRate: index % 2 === 0 ? '5.41' : '5.44',
      at: new Date(PROTOTYPE_NOW.getTime() - 5 * 3_600_000),
    });
  });

  const deliveredAt = new Date(PROTOTYPE_NOW.getTime() - 2 * 3_600_000);
  let delivered = 0;
  for (const [index, original] of orders.entries()) {
    const order = state.orders.find((o) => o.id === original.id)!;
    const view = orderView(state, order);
    if (view.fulfillment === 'ready_for_delivery' && delivered < 3) {
      delivered += 1;
      state = reducer(state, {
        type: 'confirmDelivery',
        orderId: order.id,
        quantities: Object.fromEntries(view.items.map((i) => [i.id, i.quantity])),
        at: deliveredAt,
      });
    }
    // Parte dos clientes deu adiantamento, parte pagou tudo, parte ainda não pagou.
    const share = index % 3 === 0 ? 2n : index % 5 === 1 ? 1n : 0n;
    if (share > 0n) {
      state = reducer(state, {
        type: 'registerPayment',
        orderId: order.id,
        amountMinor: view.totalMinor / share,
        method: index % 2 === 0 ? 'pix' : 'cash',
        at: order.confirmedAt,
      });
    }
  }

  return { ...state, orders: [...state.orders].sort((a, b) => b.number - a.number) };
}
