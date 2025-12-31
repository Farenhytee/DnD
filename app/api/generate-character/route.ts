import { NextRequest, NextResponse } from 'next/server'

const OPENROUTER_API_KEY = process.env.NEXT_PUBLIC_OPENROUTER_API_KEY

export async function POST(request: NextRequest) {
  try {
    const { photoBase64, customPrompt, characterClass, race } = await request.json()

    console.log('Received request:', { characterClass, race, hasPhoto: !!photoBase64 })

    if (!OPENROUTER_API_KEY) {
      console.log('Missing OpenRouter API key')
      return NextResponse.json({ error: 'Missing OpenRouter API key' }, { status: 500 })
    }

    const classDetails: Record<string, string> = {
      warrior: 'wearing battle-worn plate armor, wielding a sword or axe, battle scars',
      fighter: 'wearing battle-worn plate armor, wielding a sword or axe, battle scars',
      mage: 'wearing mystical robes, arcane symbols glowing, magical energy swirling around hands',
      wizard: 'wearing mystical robes, arcane symbols glowing, magical energy swirling around hands',
      sorcerer: 'wearing elegant robes, innate magical aura emanating from body, glowing eyes',
      rogue: 'wearing dark leather armor, hooded cloak, daggers visible, shadows surrounding',
      thief: 'wearing dark leather armor, hooded cloak, daggers visible, shadows surrounding',
      ranger: 'wearing woodland leather armor, bow and quiver, nature elements, animal companion nearby',
      paladin: 'wearing shining holy armor, divine light emanating, holy symbol visible, righteous aura',
      cleric: 'wearing religious vestments and armor, holy symbol glowing, divine light',
      barbarian: 'wearing fur and leather, muscular, tribal markings, fierce expression, large weapon',
      druid: 'wearing natural clothing with leaves and vines, nature magic, wild appearance',
      monk: 'wearing simple robes, martial arts stance, inner energy visible, serene yet powerful',
      bard: 'wearing colorful performer clothes, musical instrument, charismatic appearance',
      warlock: 'wearing dark mysterious robes, eldritch energy, otherworldly patron symbols',
      necromancer: 'wearing dark robes, death magic, skulls and bones motifs, pale complexion',
    }

    const raceDetails: Record<string, string> = {
      human: 'human features, versatile appearance',
      elf: 'pointed ears, elegant features, slender build, ethereal beauty',
      dwarf: 'shorter stature, thick beard, sturdy build, rugged features',
      halfling: 'small stature, youthful face, curly hair, cheerful appearance',
      orc: 'green or gray skin, tusks, muscular build, fierce features',
      'half-orc': 'slightly green tinted skin, small tusks, muscular, intimidating',
      tiefling: 'horns on head, reddish skin tone, tail visible, infernal heritage',
      dragonborn: 'dragon-like face with scales, no hair, draconic features',
      gnome: 'very small, large eyes, pointed ears, curious expression',
      'half-elf': 'slightly pointed ears, blend of human and elven beauty',
      tarnished: 'weathered warrior appearance, ancient runes, souls-like aesthetic',
    }

    const classStyle = classDetails[characterClass.toLowerCase()] || `${characterClass} class aesthetic and equipment`
    const raceStyle = raceDetails[race.toLowerCase()] || `${race} racial features`

    const basePrompt = `Transform this person's face into an epic fantasy D&D character portrait in 4:5 aspect ratio (portrait orientation).

Character: ${race} ${characterClass}

Race features: ${raceStyle}
Class features: ${classStyle}

Create a dramatic, high-quality fantasy art portrait in the style of classic D&D and Elden Ring artwork.
The output image MUST be in 4:5 aspect ratio (e.g., 800x1000 pixels).
The character must NOT be wearing a helmet - their face must be clearly visible.
Keep the person's facial features recognizable but stylized for fantasy.
Apply the race features to modify their appearance appropriately.
Dress and equip them according to their class.
Add dramatic lighting and an atmospheric background fitting for a dark fantasy adventure.`

    const fullPrompt = customPrompt
      ? `${basePrompt}\n\nAdditional style requests: ${customPrompt}`
      : basePrompt

    console.log('Calling OpenRouter with Nano Banana model')
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash-image-preview',
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: fullPrompt },
              {
                type: 'image_url',
                image_url: {
                  url: `data:image/jpeg;base64,${photoBase64}`,
                },
              },
            ],
          },
        ],
        modalities: ['image', 'text'],
      }),
    })

    const result = await response.json()
    console.log('Response received:', JSON.stringify(result, null, 2).substring(0, 500))

    if (!response.ok) {
      console.log('OpenRouter error:', result)
      return NextResponse.json({ error: result.error?.message || 'OpenRouter error' }, { status: response.status })
    }

    const message = result.choices?.[0]?.message
    if (!message) {
      console.log('No message in response')
      return NextResponse.json({ error: 'No response message' }, { status: 500 })
    }

    if (message.images && message.images.length > 0) {
      console.log('Found image in response')
      const imageData = message.images[0]
      console.log('Image data type:', typeof imageData)

      if (typeof imageData === 'string') {
        const base64Match = imageData.match(/^data:image\/(\w+);base64,(.+)$/)
        if (base64Match) {
          return NextResponse.json({
            image: base64Match[2],
            mimeType: `image/${base64Match[1]}`
          })
        }
        return NextResponse.json({
          image: imageData,
          mimeType: 'image/png'
        })
      }

      if (typeof imageData === 'object' && imageData.b64_json) {
        return NextResponse.json({
          image: imageData.b64_json,
          mimeType: imageData.content_type || 'image/png'
        })
      }

      if (typeof imageData === 'object' && imageData.url) {
        const urlMatch = imageData.url.match(/^data:image\/(\w+);base64,(.+)$/)
        if (urlMatch) {
          return NextResponse.json({
            image: urlMatch[2],
            mimeType: `image/${urlMatch[1]}`
          })
        }
      }

      if (typeof imageData === 'object' && imageData.image_url?.url) {
        const urlMatch = imageData.image_url.url.match(/^data:image\/(\w+);base64,(.+)$/)
        if (urlMatch) {
          return NextResponse.json({
            image: urlMatch[2],
            mimeType: `image/${urlMatch[1]}`
          })
        }
      }

      console.log('Unknown image format:', JSON.stringify(imageData).substring(0, 200))
    }

    console.log('No image found in response')
    return NextResponse.json({ error: 'No image generated' }, { status: 500 })
  } catch (error) {
    console.log('Error:', error)
    return NextResponse.json({ error: 'Server error: ' + String(error) }, { status: 500 })
  }
}
