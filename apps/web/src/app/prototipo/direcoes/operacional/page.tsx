import { Operacional } from '@/prototype/directions/operacional';
import { DirectionSwitcher } from '@/prototype/directions/switcher';

export default function Page() {
  return (
    <>
      <DirectionSwitcher />
      <div className="dir-a">
        <Operacional />
      </div>
    </>
  );
}
