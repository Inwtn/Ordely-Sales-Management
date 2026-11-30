import { redirect } from 'next/navigation';

/** As sobras passaram para o estoque (E10); quem guardou o endereço chega lá. */
export default function Page() {
  redirect('/estoque');
}
