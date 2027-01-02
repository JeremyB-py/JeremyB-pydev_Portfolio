# CinderSpark: A studio site in three worlds

I sketched the first and last scenes together. You’d leave a campfire, follow a spark through three planets and come back to the same fire. This time you’d be facing St. Louis, where I run CinderSpark.

Each planet introduces one part of the studio. I wanted the trip to be worth taking, even though someone looking for help with a broken website might want to skip straight to the conversation.

[Follow the spark on the live site](https://www.cinderspark.dev/)

## Planning the flight

I prototyped the Games planet first. It was the quickest way to answer a question that would affect every scene. Could you tell how the landscape was changing as you flew over it?

I tried both 2.5D and 3D. The 3D version ran more smoothly on my test device, and putting the camera behind the spark made the changes easier to follow. I kept the route and moved the camera closer to the ground on each lap.

<figure>
  <a href="../media/cinderspark/camp.png">
    <picture>
      <source media="(min-width: 721px)" srcset="../media/cinderspark/camp-desktop.png" width="1250" height="814">
      <img src="../media/cinderspark/camp.png" width="780" height="1688" alt="A blue campfire beside a wooden notice board with shortcuts to Consulting, Apps and Games.">
    </picture>
  </a>
  <figcaption>The notice board is a working menu. Pick a planet or scroll up into the sky.</figcaption>
</figure>

## Three ways to tell a story

**Consulting** unfolds like a cardboard model. A bakery starts on one street. As its website takes shape, paper pages spread out from the shop in every direction.

**Apps** takes its cues from animation. Two runners chase each other over rooftops in stepped poses while the camera glides at full speed. Keeping those motions separate helped the chase feel hand-drawn.

**Games** revisits the same landscape three times. At the water’s edge, the first boats become a dock and eventually a floating town built from salvaged ships. Each change starts where a cinder lands.

<figure>
  <a href="../media/cinderspark/orbit.png">
    <picture>
      <source media="(min-width: 721px)" srcset="../media/cinderspark/orbit-desktop.png" width="1250" height="814">
      <img src="../media/cinderspark/orbit.png" width="780" height="1688" alt="The Consulting planet with a folded bakery, trees and a coastal road next to the travel guide.">
    </picture>
  </a>
  <figcaption>You can spin the planet to find the bakery or jump straight there from the travel guide.</figcaption>
</figure>

## Where I lost the spark

On my phone, I kept swiping when I reached a planet. The page was moving, but the planet barely changed size. Even knowing how I’d built it, I wondered if the scroll had stopped working.

I started the camera farther out so each swipe brought the planet visibly closer. Then I added a small spark circling it. That helped until I watched the handoff. The spark I’d been following disappeared and another one was already in orbit.

I curved the flight path into the orbit and made the trail follow the turn. My test was simple. **Could I keep my eyes on the same spark if I stopped halfway through the turn and scrolled backward?** Once I could do that on all three planets, I moved on.

## Making the journey optional

From the first screen, pick **Consulting** on the notice board, choose **Fix a bug** and open a project brief with that topic already filled in. The travel guide offers the same shortcut from anywhere along the route.

I test the shortcuts alongside the flight. On a phone that means checking what happens when someone swipes over a link, rotates halfway through a scene or closes a panel and expects to be exactly where they left off.

[Visit CinderSpark](https://www.cinderspark.dev/)
