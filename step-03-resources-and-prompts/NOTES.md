https://learn-mcp-step-03.huzafi.workers.dev/mcp

# Step 03: Resources and Prompts — notes

## Why prompts are rarely used today, and how a skill over MCP differs

My answers in my own words:

1. Manager ko summarize_notes nahi dikhega kyun ke wo prompt hai.
2. Skill ko chunta hai jab usko koi specific kaam karwana ho.
3. Skill har alag alag app mae easily isliye chal jati hai kyun ke wo sirf aik file hoti hai (SKILL.md) aur us file mae sirf markdown hoti hai.

I had help understanding answers 1 and 2.

## Tool, resource or prompt?

Mere hisaab se list_notes, get_note, create_note aur delete_note tools hain kyun ke inko AI khud chunta hai. list_notes aur get_note sirf parhte hain, create_note aur delete_note data badalte hain.
note://{id} resource hai kyun ke ye sirf parhne wala data hai, jo app ya user attach karta hai.
summarize_notes prompt hai kyun ke ye tayyar request hai, jo user menu se chunta hai.
list_notes aur resources/list dono rahenge kyun ke list_notes AI ke kaam aata hai aur resources/list app ke, taake user note attach kar sake.
I had help understanding this.

## Testing in Claude, ChatGPT and MCP Inspector

- In claude.ai, the "Summarize notes" prompt appeared under + > Plugins and worked with the Hotel Lira note.
- I did not find a way to attach a note as a resource in claude.ai, so I checked resources in MCP Inspector: list and read worked (inspector.png).
- In ChatGPT, asking about Hotel Lira returned the saved note, but I saw no option for the prompt or for attaching a resource.
- I did not test Claude Desktop.

## Reflection

What I Learned : Is Step 03 mae maine resources and prompts ke baare mae seekha ke wo kia hote hain mcp server mae or unka kia faida hota hai wrna ise pehle sirf mujhe tools ka pta tah

What was Hard and How I got Past it : Yr wo to Tumhe khud pta hai ke mujhe ios Step 03 mae mujhe kis cheze mae issue aaya tha thora wo sawal ka jawab dene mae wo fil in the blanks mae or 2 wo (summarize_note) ko claude.ai mae dhoondhne mae joke 2 maine Passed & solve krliye

What I will learn next my own : Inshallah ab mae mcp server mae prompts and resources ke baare mae or detailed se parhun ga Agent factory book panaversity se
