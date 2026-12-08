type Scene = "station" | "cafe" | "evening";
type Result = "unaided" | "assisted" | "miss";

// Authored responses describe this imagined encounter, never a real travel fact.
const reactions: Record<string, Record<Result, string>> = {
  "next-train": {
    unaided: "The clerk points to the next departure on the board.",
    assisted: "The clerk waits while you find the question, then points out the next train.",
    miss: "The clerk circles the next departure. Ask when that train leaves.",
  },
  platform: {
    unaided: "The clerk turns your ticket over and writes the platform number.",
    assisted: "You check the word for platform. The clerk writes the number on your ticket.",
    miss: "The clerk points to two platforms. Ask which one you need.",
  },
  "return-ticket": {
    unaided: "The clerk slides the outward and return tickets under the glass.",
    assisted: "You check your phrasebook and receive both parts of the ticket.",
    miss: "The clerk traces a journey out and back. Ask for a round trip.",
  },
  coffee: {
    unaided: "The host sets a cup of coffee on the counter.",
    assisted: "You glance at your notes. The host pours your coffee.",
    miss: "The host lifts the coffee pot and waits for your order.",
  },
  takeaway: {
    unaided: "The host folds the paper bag and hands you your order.",
    assisted: "You check how to say it. The host packs your food to go.",
    miss: "The host points to a plate, then a paper bag. Say that you want to take it with you.",
  },
  delicious: {
    unaided: "The host grins and passes your compliment to the cook.",
    assisted: "You find the words in your notes and the cook gives you a wave.",
    miss: "The cook looks up from the stove. Tell them how good the meal was.",
  },
  "little-language": {
    unaided: "Your host nods and takes the next sentence slowly.",
    assisted: "You explain with help from your notes. Your host slows down.",
    miss: "Your host waits. Explain that you speak a little of the language.",
  },
  "not-understand": {
    unaided: "Your host picks up a map and explains again with a gesture.",
    assisted: "You find the phrase and your host tries a simpler explanation.",
    miss: "Your host notices the puzzled look. Tell them you don’t understand.",
  },
  "meet-tomorrow": {
    unaided: "Your host points to tomorrow on the calendar and nods.",
    assisted: "With your phrasebook open, you arrange to meet the next day.",
    miss: "Your host taps tomorrow’s date. Ask about meeting then.",
  },
  "train-station": {
    unaided: "The street guide turns the map toward you and traces a route to the station.",
    assisted: "You check your phrasebook. The guide waits, then traces the station route on the map.",
    miss: "The guide pauses with a finger above the map. Try asking where the station is.",
  },
  "one-ticket": {
    unaided: "The clerk tears a ticket from the roll and slides it beneath the glass.",
    assisted: "With the phrasebook beside you, you make your request. One ticket slides beneath the glass.",
    miss: "The clerk holds up one finger beside the ticket roll, giving you a clue to the request.",
  },
  "what-time": {
    unaided: "The clerk taps the station clock, then turns the departure board toward you.",
    assisted: "You find the question in your notes. The clerk points from the clock to the departure board.",
    miss: "The clerk gestures toward the clock. The question you need is about the time.",
  },
  left: {
    unaided: "The traveler follows your gesture and takes the passage on the left.",
    assisted: "You check the direction in your notes. The traveler nods and takes the left passage.",
    miss: "The traveler stops at the fork. Look at the left passage before trying the direction again.",
  },
  right: {
    unaided: "The traveler turns right, waving back as the passage opens ahead.",
    assisted: "A glance at your phrasebook settles the direction. The traveler turns right.",
    miss: "The traveler waits at the fork. The passage you are pointing out is on the right.",
  },
  "bus-airport": {
    unaided: "The guide opens the connecting-bus timetable and checks the airport route with you.",
    assisted: "You read your question from the phrasebook. The guide brings out the airport-bus timetable.",
    miss: "The guide points to a bus symbol and an airplane symbol. Ask whether the bus reaches the airport.",
  },
  bathroom: {
    unaided: "The clerk points down a quieter corridor toward the facilities sign.",
    assisted: "You find the question in your notes. The clerk points you toward the facilities sign.",
    miss: "The clerk waits while you look for the question about the bathroom.",
  },
  water: {
    unaided: "A glass of water slides across the counter, catching the café light.",
    assisted: "You order with your phrasebook open. The host sets a glass of water beside you.",
    miss: "The host rests a hand beside the water jug. That is the drink you are asking for.",
  },
  bill: {
    unaided: "The host folds the bill into a little tray and brings it to your table.",
    assisted: "You check the phrase for paying. The host returns with the bill in a little tray.",
    miss: "The host pauses beside your cleared table. You want to ask for the bill.",
  },
  "table-two": {
    unaided: "The host pulls out two chairs at a table beside the window.",
    assisted: "Your phrasebook helps with the request. The host leads you to a table with two chairs.",
    miss: "The host holds up two fingers beside the seating plan. Ask for a table for two.",
  },
  menu: {
    unaided: "The host places a menu in front of you and turns it the right way up.",
    assisted: "You find the request in your notes. A menu lands softly on your table.",
    miss: "The host lifts a menu from the stack, waiting for your request.",
  },
  "no-meat": {
    unaided: "The host makes a note about your meal and turns toward the kitchen.",
    assisted: "You use your notes to explain your diet. The host writes the request for the kitchen.",
    miss: "The host sets the order pad back on the table. Explain that you do not eat meat.",
  },
  "contains-milk": {
    unaided: "The host brings over the ingredient list so you can check the dish together.",
    assisted: "You read the ingredient question from your notes. The host brings out the dish's ingredient list.",
    miss: "The host waits beside the dish. Your question is whether it contains milk.",
  },
  "good-evening": {
    unaided: "Your host returns the evening greeting and opens the gate a little wider.",
    assisted: "You glance at your phrasebook before greeting your host. The gate swings open in welcome.",
    miss: "Your host smiles beneath the porch light. Try an evening greeting.",
  },
  "see-you-tomorrow": {
    unaided: "Your host waves from the doorway. Tomorrow's meeting is settled.",
    assisted: "You find tomorrow's farewell in your notes. Your host waves you off from the doorway.",
    miss: "Your host points to tomorrow on the calendar. This goodbye is only until then.",
  },
  "my-name": {
    unaided: "Your host repeats Alex and writes your name beside the guest-room key.",
    assisted: "You use your notes to introduce yourself as Alex. Your host adds the name beside the key.",
    miss: "Your host holds the guest card ready. Introduce yourself as Alex.",
  },
  "your-name": {
    unaided: "Your host introduces themself, then turns the guest card back toward you.",
    assisted: "You check how to ask a name. Your host answers with a small welcoming bow.",
    miss: "Your host touches their name badge. Ask what their name is.",
  },
  "nice-to-meet": {
    unaided: "Your host answers warmly and draws another chair into the circle of porch light.",
    assisted: "Your phrasebook helps you offer a friendly introduction. Your host draws up a chair.",
    miss: "Your host keeps a chair ready. Tell them you are glad to meet them.",
  },
  "where-from": {
    unaided: "Your host unfolds a small map and points out the place they come from.",
    assisted: "You find the question in your notes. Your host reaches for a map to show where they are from.",
    miss: "Your host opens a map between you. Ask where they come from.",
  },
  hello: {
    unaided: "Your host returns your greeting and makes room for you on the porch.",
    assisted: "You check the greeting in your phrasebook. Your host welcomes you onto the porch.",
    miss: "Your host raises a hand in greeting and gives you a moment to answer.",
  },
  goodbye: {
    unaided: "Your host waves as you step back into the evening street.",
    assisted: "You find a farewell in your notes. Your host waves from the warm doorway.",
    miss: "Your host waits by the open door. Say goodbye before stepping outside.",
  },
};

const fallback: Record<Scene, Record<Result, string>> = {
  station: { unaided: "The clerk nods and turns back to the departure board.", assisted: "You consult your phrasebook, and the clerk waits while you finish.", miss: "The clerk pauses and gives you time to find the phrase." },
  cafe: { unaided: "The host nods and adds a line to the order pad.", assisted: "With your phrasebook open, you finish the request. The host nods.", miss: "The host sets the order pad down and gives you a moment to try the phrase." },
  evening: { unaided: "Your host smiles, and the conversation continues beneath the porch light.", assisted: "You consult your notes. Your host waits, then welcomes you back into the conversation.", miss: "Your host gives you an encouraging smile and time to find the words." },
};

export function encounterReaction(conceptId: string, scene: Scene, result: Result): string {
  return reactions[conceptId]?.[result] ?? fallback[scene][result];
}
