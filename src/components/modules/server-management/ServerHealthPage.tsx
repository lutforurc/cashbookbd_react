import HelmetTitle from '../../utils/others/HelmetTitle';
import ServerHealthTab from '../support/ServerHealthTab';
import ClientSizes from './ClientSizes';

/** Server Management → Server Health: the server's state, then the room each client takes. */
const ServerHealthPage = () => (
  <>
    <HelmetTitle title="Server Health" />
    <ServerHealthTab />
    <ClientSizes />
  </>
);

export default ServerHealthPage;
