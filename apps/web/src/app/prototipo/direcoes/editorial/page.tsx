import { Editorial } from '@/prototype/directions/editorial';
import { DirectionSwitcher } from '@/prototype/directions/switcher';

export default function Page() {
  return (
    <>
      <DirectionSwitcher />
      <div className="dir-c">
        <Editorial />
      </div>
    </>
  );
}
