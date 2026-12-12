import {loginPrompt} from "../ui.js";
import {session} from "../api.js";
import {page,note} from "../shared.js";
import {board} from "../dossiers.js";
export const title="Професор";
export default async function professor({refresh}){
 const active=session.user?.role==="professor";
 return page("02 / Професор","Препорака за студент","Избери барање, прегледај го академскиот профил и сними или напиши мислење. Провери го преписот пред да го внесеш во досието.",
 active?note("Најавен професор · "+session.user.name+" · #"+session.user.id+" · Прикажани се само барањата упатени до тебе."):null,
 active?await board(true):loginPrompt("professor","За своја сметка избери Најава / демо.",refresh));
}
