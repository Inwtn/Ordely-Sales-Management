import { Balcao } from '@/prototype/directions/balcao';
import { DirectionSwitcher } from '@/prototype/directions/switcher';

export default function Page() {
  return (
    <>
      <DirectionSwitcher />
      <div className="dir-b">
        <Balcao />
      </div>
    </>
  );
}
