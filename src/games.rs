//! what game is running right now. we look at process names every second and match them to a list, like discord does
//! nothing leaves the computer except the game's name, and only if you turned it on

use crate::{tell, Msg};
use std::collections::BTreeMap;
use std::sync::mpsc::{channel, Receiver, RecvTimeoutError, Sender};
use std::time::Duration;
use windows::Win32::Foundation::CloseHandle;
use windows::Win32::System::Diagnostics::ToolHelp::{CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W, TH32CS_SNAPPROCESS};

/// how often we look. a snapshot of the process list is cheap, so every second is fine
const LOOK: Duration = Duration::from_secs(1);

/// exe name in lowercase -> what people call the game
/// only names that belong to one game. generic engine names like client-win64-shipping.exe would show the wrong game,
/// and so would hl.exe (counter-strike 1.6 runs on it too) and hl2.exe (portal, counter-strike: source and lots of mods)
const KNOWN: &[(&str, &str)] = &[
    ("cs2.exe", "Counter-Strike 2"),
    ("csgo.exe", "Counter-Strike: Global Offensive"),
    ("dota2.exe", "Dota 2"),
    ("valorant-win64-shipping.exe", "VALORANT"),
    ("leagueoflegends.exe", "League of Legends"),
    ("league of legends.exe", "League of Legends"),
    ("r5apex.exe", "Apex Legends"),
    ("r5apex_dx12.exe", "Apex Legends"),
    ("fortniteclient-win64-shipping.exe", "Fortnite"),
    ("minecraft.windows.exe", "Minecraft"),
    ("robloxplayerbeta.exe", "Roblox"),
    ("gta5.exe", "Grand Theft Auto V"),
    ("gta5_enhanced.exe", "Grand Theft Auto V"),
    ("gtaiv.exe", "Grand Theft Auto IV"),
    ("gta-sa.exe", "GTA: San Andreas"),
    ("gta_sa.exe", "GTA: San Andreas"),
    ("rdr2.exe", "Red Dead Redemption 2"),
    ("cyberpunk2077.exe", "Cyberpunk 2077"),
    ("witcher3.exe", "The Witcher 3"),
    ("eldenring.exe", "ELDEN RING"),
    ("darksoulsiii.exe", "Dark Souls III"),
    ("sekiro.exe", "Sekiro"),
    ("bg3.exe", "Baldur's Gate 3"),
    ("bg3_dx11.exe", "Baldur's Gate 3"),
    ("starfield.exe", "Starfield"),
    ("skyrimse.exe", "Skyrim"),
    ("tesv.exe", "Skyrim"),
    ("fallout4.exe", "Fallout 4"),
    ("falloutnv.exe", "Fallout: New Vegas"),
    ("rustclient.exe", "Rust"),
    ("pubg.exe", "PUBG"),
    ("tslgame.exe", "PUBG"),
    ("overwatch.exe", "Overwatch 2"),
    ("wow.exe", "World of Warcraft"),
    ("hearthstone.exe", "Hearthstone"),
    ("diablo iv.exe", "Diablo IV"),
    ("cod.exe", "Call of Duty"),
    ("cod24-cod.exe", "Call of Duty"),
    ("modernwarfare.exe", "Call of Duty: Modern Warfare"),
    ("rainbowsix.exe", "Rainbow Six Siege"),
    ("rainbowsix_vulkan.exe", "Rainbow Six Siege"),
    ("rocketleague.exe", "Rocket League"),
    ("fc25.exe", "EA SPORTS FC 25"),
    ("fc26.exe", "EA SPORTS FC 26"),
    ("eafc25.exe", "EA SPORTS FC 25"),
    ("eafc26.exe", "EA SPORTS FC 26"),
    ("bf2042.exe", "Battlefield 2042"),
    ("bf6.exe", "Battlefield 6"),
    ("deadbydaylight-win64-shipping.exe", "Dead by Daylight"),
    ("phasmophobia.exe", "Phasmophobia"),
    ("lethal company.exe", "Lethal Company"),
    ("repo.exe", "R.E.P.O."),
    ("among us.exe", "Among Us"),
    ("terraria.exe", "Terraria"),
    ("stardew valley.exe", "Stardew Valley"),
    ("hollow_knight.exe", "Hollow Knight"),
    ("hollow knight silksong.exe", "Hollow Knight: Silksong"),
    ("hades.exe", "Hades"),
    ("hades2.exe", "Hades II"),
    ("celeste.exe", "Celeste"),
    ("undertale.exe", "Undertale"),
    ("deltarune.exe", "DELTARUNE"),
    ("osu!.exe", "osu!"),
    ("geometrydash.exe", "Geometry Dash"),
    ("factorio.exe", "Factorio"),
    ("satisfactory.exe", "Satisfactory"),
    ("factorygame-win64-shipping.exe", "Satisfactory"),
    ("valheim.exe", "Valheim"),
    ("palworld-win64-shipping.exe", "Palworld"),
    ("eurotrucks2.exe", "Euro Truck Simulator 2"),
    ("amtrucks.exe", "American Truck Simulator"),
    ("cities.exe", "Cities: Skylines"),
    ("cities2.exe", "Cities: Skylines II"),
    ("sims4.exe", "The Sims 4"),
    ("ts4_x64.exe", "The Sims 4"),
    ("civilizationvi.exe", "Civilization VI"),
    ("civ7.exe", "Civilization VII"),
    ("eu4.exe", "Europa Universalis IV"),
    ("hoi4.exe", "Hearts of Iron IV"),
    ("stellaris.exe", "Stellaris"),
    ("ck3.exe", "Crusader Kings III"),
    ("worldoftanks.exe", "World of Tanks"),
    ("tanki.exe", "Мир танков"),
    ("worldofwarships.exe", "World of Warships"),
    ("aces.exe", "War Thunder"),
    ("warframe.x64.exe", "Warframe"),
    ("destiny2.exe", "Destiny 2"),
    ("pathofexile.exe", "Path of Exile"),
    ("pathofexile_x64.exe", "Path of Exile"),
    ("pathofexile2.exe", "Path of Exile 2"),
    ("genshinimpact.exe", "Genshin Impact"),
    ("starrail.exe", "Honkai: Star Rail"),
    ("zenlesszonezero.exe", "Zenless Zone Zero"),
    ("wuthering waves.exe", "Wuthering Waves"),
    ("helldivers2.exe", "HELLDIVERS 2"),
    ("marvel-win64-shipping.exe", "Marvel Rivals"),
    ("deadlock.exe", "Deadlock"),
    ("project8.exe", "Deadlock"),
    ("tarkov.exe", "Escape from Tarkov"),
    ("escapefromtarkov.exe", "Escape from Tarkov"),
    ("cstrike_win64.exe", "Counter-Strike: Source"),
    ("hlvr.exe", "Half-Life: Alyx"),
    ("portal2.exe", "Portal 2"),
    ("left4dead2.exe", "Left 4 Dead 2"),
    ("tf_win64.exe", "Team Fortress 2"),
    ("gmod.exe", "Garry's Mod"),
    ("subnautica.exe", "Subnautica"),
    ("thelongdark.exe", "The Long Dark"),
    ("tld.exe", "The Long Dark"),
    ("dyinglightgame.exe", "Dying Light"),
    ("dyinglightgame_x64_rwdi.exe", "Dying Light 2"),
    ("re4.exe", "Resident Evil 4"),
    ("re2.exe", "Resident Evil 2"),
    ("re8.exe", "Resident Evil Village"),
    ("dmc5.exe", "Devil May Cry 5"),
    ("monsterhunterwilds.exe", "Monster Hunter Wilds"),
    ("monsterhunterworld.exe", "Monster Hunter: World"),
    ("nightreign.exe", "ELDEN RING NIGHTREIGN"),
    ("doomthedarkages.exe", "DOOM: The Dark Ages"),
    ("doometernalx64vk.exe", "DOOM Eternal"),
    ("ultrakill.exe", "ULTRAKILL"),
    ("hotlinemiami.exe", "Hotline Miami"),
    ("hotlinemiami2.exe", "Hotline Miami 2"),
    ("isaac-ng.exe", "The Binding of Isaac"),
    ("balatro.exe", "Balatro"),
    ("slaythespire.exe", "Slay the Spire"),
    ("vampire survivors.exe", "Vampire Survivors"),
    ("dontstarve_steam.exe", "Don't Starve"),
    ("dontstarve_steam_x64.exe", "Don't Starve Together"),
    ("thefinals.exe", "THE FINALS"),
    ("sotgame.exe", "Sea of Thieves"),
    ("forzahorizon5.exe", "Forza Horizon 5"),
    ("nfs heat.exe", "Need for Speed Heat"),
    ("nfs13.exe", "Need for Speed: Most Wanted"),
    ("beamng.drive.exe", "BeamNG.drive"),
    ("assettocorsa.exe", "Assetto Corsa"),
    ("acs.exe", "Assetto Corsa"),
    ("arma3_x64.exe", "Arma 3"),
    ("dayz_x64.exe", "DayZ"),
    ("stalker2-win64-shipping.exe", "S.T.A.L.K.E.R. 2"),
    ("xrengine.exe", "S.T.A.L.K.E.R."),
    ("metroexodus.exe", "Metro Exodus"),
    ("atomicheart-win64-shipping.exe", "Atomic Heart"),
    ("smite2-win64-shipping.exe", "SMITE 2"),
    ("brawlhalla.exe", "Brawlhalla"),
    ("paladins.exe", "Paladins"),
    ("fallguys_client_game.exe", "Fall Guys"),
    ("fallguys_client.exe", "Fall Guys"),
    ("ror2.exe", "Risk of Rain 2"),
    ("risk of rain 2.exe", "Risk of Rain 2"),
    ("raft.exe", "Raft"),
    ("thegreen.exe", "Green Hell"),
    ("theforest.exe", "The Forest"),
    ("sonsoftheforest.exe", "Sons of the Forest"),
    ("7daystodie.exe", "7 Days to Die"),
    ("projectzomboid64.exe", "Project Zomboid"),
    ("rimworldwin64.exe", "RimWorld"),
    ("oxygennotincluded.exe", "Oxygen Not Included"),
    ("kenshi_x64.exe", "Kenshi"),
    ("mount & blade ii bannerlord.exe", "Mount & Blade II: Bannerlord"),
    ("bannerlord.exe", "Mount & Blade II: Bannerlord"),
    ("totalwarhammer3.exe", "Total War: WARHAMMER III"),
    ("starcraft ii.exe", "StarCraft II"),
    ("sc2_x64.exe", "StarCraft II"),
    ("aoe2de_s.exe", "Age of Empires II"),
    ("relicdominionwin64.exe", "Age of Empires IV"),
    ("chess.exe", "Chess"),
];

pub enum Cmd {
    /// look or don't, and your own extra games ("file.exe = name" lines)
    Use(bool, String),
}

/// "file.exe = name", one per line. a line without "=" means the file name is the game's name
/// a whole path is fine too, that's what "copy as path" gives you, quotes and all
pub fn own(text: &str) -> BTreeMap<String, String> {
    text.lines()
        .filter_map(|l| {
            let (exe, name) = l.split_once('=').unwrap_or((l, ""));
            let file = exe.trim().trim_matches('"').rsplit(['\\', '/']).next().unwrap_or("").trim();
            // the last four bytes are plain ascii here, so the cut can't land inside a letter
            let stem = if file.to_ascii_lowercase().ends_with(".exe") { &file[..file.len() - 4] } else { file };
            if stem.is_empty() || file.len() > 100 {
                return None;
            }
            let name = name.trim();
            let name = if name.is_empty() { stem } else { name };
            Some((stem.to_lowercase() + ".exe", name.chars().take(80).collect::<String>()))
        })
        .take(100)
        .collect()
}

/// which game, out of the names of everything that runs. yours win over ours
pub fn pick<'a>(running: impl IntoIterator<Item = &'a str>, own: &BTreeMap<String, String>) -> Option<String> {
    let mut found: Option<String> = None;
    for p in running {
        let p = p.to_lowercase();
        if let Some(n) = own.get(&p) {
            return Some(n.clone());
        }
        if found.is_none() {
            found = KNOWN.iter().find(|(e, _)| *e == p).map(|(_, n)| n.to_string());
        }
    }
    found
}

/// names of all processes right now. none if windows didn't say, which isn't the same as "nothing runs"
fn running() -> Option<Vec<String>> {
    let mut out = vec![];
    unsafe {
        let snap = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0).ok()?;
        let mut e = PROCESSENTRY32W { dwSize: std::mem::size_of::<PROCESSENTRY32W>() as u32, ..Default::default() };
        let mut more = Process32FirstW(snap, &mut e).is_ok();
        while more {
            let n = e.szExeFile.iter().position(|&c| c == 0).unwrap_or(e.szExeFile.len());
            out.push(String::from_utf16_lossy(&e.szExeFile[..n]));
            more = Process32NextW(snap, &mut e).is_ok();
        }
        let _ = CloseHandle(snap);
    }
    (!out.is_empty()).then_some(out)
}

fn run(rx: Receiver<Cmd>) {
    let (mut on, mut mine) = (false, BTreeMap::new());
    let mut last: Option<String> = None;
    loop {
        // turned off means nothing to look at, so sleep until the settings change
        let cmd = if on { rx.recv_timeout(LOOK) } else { rx.recv().map_err(|_| RecvTimeoutError::Disconnected) };
        match cmd {
            Ok(Cmd::Use(o, text)) => (on, mine) = (o, own(&text)),
            Err(RecvTimeoutError::Disconnected) => return,
            Err(RecvTimeoutError::Timeout) => {}
        }
        let now = if on {
            // one failed look doesn't mean the game closed, or the status would blink
            let Some(all) = running() else { continue };
            pick(all.iter().map(String::as_str), &mine)
        } else {
            None
        };
        if now != last {
            last = now.clone();
            tell(Msg::Game(now));
        }
    }
}

pub fn start() -> Sender<Cmd> {
    let (tx, rx) = channel();
    std::thread::spawn(move || run(rx));
    tx
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn picks() {
        let none = BTreeMap::new();
        assert_eq!(pick(["explorer.exe", "CS2.exe"], &none).as_deref(), Some("Counter-Strike 2"));
        assert_eq!(pick(["explorer.exe", "steam.exe"], &none), None);
        let mine = own("mygame.exe = моя игра\n  other  \n\n");
        assert_eq!(mine.get("other.exe").map(String::as_str), Some("other"));
        assert_eq!(pick(["cs2.exe", "MyGame.exe"], &mine).as_deref(), Some("моя игра"));
    }

    #[test]
    fn own_lines() {
        let mine = own("\"C:\\Games\\My Game\\MyGame.EXE\"\nD:/x/Two.exe = вторая\n.exe = nope\n= nope\n");
        assert_eq!(mine.len(), 2);
        assert_eq!(mine.get("mygame.exe").map(String::as_str), Some("MyGame"));
        assert_eq!(mine.get("two.exe").map(String::as_str), Some("вторая"));
    }

    /// pick compares lowercase names as they are
    #[test]
    fn known_is_lowercase() {
        assert!(KNOWN.iter().all(|(e, _)| e.ends_with(".exe") && *e == e.to_lowercase()));
    }
}
