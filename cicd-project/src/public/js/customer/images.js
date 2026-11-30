(() => {
  const STALL_IMAGES = {
    'Foodgonomy':
      'https://images.unsplash.com/photo-1603362548634-f26e6ce7237a?q=80&w=1074&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Our Sweet Toast':
      'https://images.unsplash.com/photo-1484723091739-30a097e8f929?w=600&h=400&fit=crop',
    'Canopy Greens':
      'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=600&h=400&fit=crop',
    'Japanese Food':
      'https://images.unsplash.com/photo-1569050467447-ce54b3bbc37d?w=600&h=400&fit=crop',
    'Western Food':
      'https://images.unsplash.com/photo-1432139509613-5c4255815697?w=600&h=400&fit=crop',
    'Hello Handmade Noodles':
      'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=600&h=400&fit=crop',
  };

  const ITEM_IMAGES = {
    'Just Yogurt Petite':
      'https://images.unsplash.com/photo-1786912029812-f1516e62b8f4?q=80&w=880&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Just Yogurt Regular':
      'https://images.unsplash.com/photo-1786386370191-6c427763c0a3?q=80&w=627&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Just Yogurt Grande':
      'https://images.unsplash.com/photo-1786386370191-6c427763c0a3?q=80&w=627&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Petite Yogurt with 1 Topping':
      'https://images.unsplash.com/photo-1669127045641-0ae683639570?q=80&w=688&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Regular Yogurt with 2 Toppings':
      'https://images.unsplash.com/photo-1670843838196-0c1c15e85d5e?q=80&w=1169&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Grande Yogurt with 3 Toppings':
      'https://images.unsplash.com/photo-1593450298197-e6031f033a44?q=80&w=1170&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Parfait with 5 Toppings':
      'https://images.unsplash.com/photo-1615522894493-2f3e3fda615c?q=80&w=687&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Extra Topping':
      'https://images.unsplash.com/photo-1601493701002-3223e7e1ebaf?q=80&w=1074&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Braised Pig Trotter':
      'https://images.unsplash.com/photo-1623130320585-28986bf80859?q=80&w=687&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Braised Pork Belly with Preserved Vegetable':
      'https://images.unsplash.com/photo-1681586745894-a049bcf07499?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Braised Pork Rib & Pork Belly':
      'https://images.unsplash.com/photo-1623130161074-1ec8ec4abaa0?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Dumpling Noodle Soup':
      'https://images.unsplash.com/photo-1559948271-7d5c98d2e951?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Fried Fish / Slice Fish Thick Bee Hoon':
      'https://images.unsplash.com/photo-1628839168545-bfa1bc1d6706?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Mee Hoon Kueh':
      'https://images.unsplash.com/photo-1624765660269-c65996cf4b1b?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Pig Liver Mee Sua Soup':
      'https://plus.unsplash.com/premium_photo-1723874599664-88a944d4e375?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Pig Organ / Pig Stomach Soup':
      'https://images.unsplash.com/photo-1598230787316-5511178d6f58?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Seafood / Double Fish Soup':
      'https://images.unsplash.com/photo-1548592806-482f9b023d51?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Seafood / Double Fish Tom Yam Thin Bee Hoon':
      'https://images.unsplash.com/photo-1645066804237-08145dd196e9?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Slice Fish / Fried Fish Soup':
      'https://images.unsplash.com/photo-1616557938378-1128a35743a3?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Spicy Beef Dry Noodles':
      'https://images.unsplash.com/photo-1618173492092-8a5a5be69006?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Spicy Pork Rib Dry Noodles':
      'https://images.unsplash.com/photo-1619103828767-a560b4a6f666?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'White Rice / Noodles / Vegetables':
      'https://plus.unsplash.com/premium_photo-1701011134086-a693096c03a4?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Yu Mee / Ban Mee':
      'https://images.unsplash.com/photo-1718065598492-409b7a570b9b?q=80&w=687&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Add-On Side (Normal)':
      'https://plus.unsplash.com/premium_photo-1666919621440-c883c880d482?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Add-On Side (Premium)':
      'https://images.unsplash.com/photo-1662982693758-f69fcb81e7d2?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Beancurd Skin':
      'https://images.unsplash.com/photo-1679572471586-e32ee62e2eb1?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    Corn: 'https://images.unsplash.com/photo-1760361571822-1984e9a5887d?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    Dressing:
      'https://images.unsplash.com/photo-1649509857226-b6f8ab4e6384?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    Egg: 'https://images.unsplash.com/photo-1635439811833-777cd1135214?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Fill-Me-Up Bowl':
      'https://images.unsplash.com/photo-1758721217610-a5d729a319e9?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Low Calorie Bowl':
      'https://images.unsplash.com/photo-1607532941433-304659e8198a?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Olive Rice':
      'https://images.unsplash.com/photo-1789991184293-224a84e41900?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    Pasta:
      'https://plus.unsplash.com/premium_photo-1664478288635-b9703a502393?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Potato Salad':
      'https://plus.unsplash.com/premium_photo-1676313449554-e12b4754957b?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Signature Bowl':
      'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    Tomatoes:
      'https://plus.unsplash.com/premium_photo-1725902075652-837a57b4f4d9?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Veg Meat Ball':
      'https://plus.unsplash.com/premium_photo-1712428791074-57a9365a2ad4?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Beef Curry Rice':
      'https://images.unsplash.com/photo-1633457027853-106d9bed16ce?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Cheese Omelette Rice with Chicken Katsu Curry':
      'https://images.unsplash.com/photo-1723208841184-3d91ba244c60?q=80&w=1171&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Chicken Katsu Curry Rice':
      'https://plus.unsplash.com/premium_photo-1712758600801-461f567f7941?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Chicken Katsu Curry Udon':
      'https://images.unsplash.com/photo-1625189657980-b419b768b0f6?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Chicken Katsu Don Rice':
      'https://images.unsplash.com/photo-1624517607896-bb5dfd8f5764?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Chicken Katsu Rice with Teriyaki Sauce':
      'https://images.unsplash.com/photo-1687966699414-095ca9c35593?q=80&w=736&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Chicken Oyako Don Rice':
      'https://images.unsplash.com/photo-1611552620707-84d91cc1ccf0?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Chicken Teriyaki Rice':
      'https://images.unsplash.com/photo-1609183480237-ccbb2d7c5772?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Chicken Udon Soup':
      'https://images.unsplash.com/photo-1669626389217-84f0a7bdf9f5?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Fish Katsu Curry Rice':
      'https://images.unsplash.com/photo-1762752894236-554f9cff2fdb?q=80&w=880&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Fried Beef with BBQ Sauce':
      'https://images.unsplash.com/photo-1735279852005-6a81f0482a49?q=80&w=687&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Fried Black Pepper beef Udon':
      'https://images.unsplash.com/photo-1632381151399-cf5877736890?q=80&w=1074&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Fried Chicken with BBQ Sauce':
      'https://plus.unsplash.com/premium_photo-1667683471745-2327853febc1?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Kitsune Udon or Somen Soup':
      'https://images.unsplash.com/photo-1707201124182-099f3d98bb90?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Salmon Teriyaki Rice':
      'https://images.unsplash.com/photo-1675209705883-7aec595f5aa8?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Unatama Don Rice':
      'https://images.unsplash.com/photo-1682566509568-ded8649b26bb?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Apollo Bread':
      'https://images.unsplash.com/photo-1598373182133-52452f7691ef?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Blueberry Toast':
      'https://images.unsplash.com/photo-1620921575116-fb8902865f81?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Breakfast Set':
      'https://images.unsplash.com/photo-1495214783159-3503fd1b572d?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Butter Toast':
      'https://images.unsplash.com/photo-1619095956510-24c12e2c4b9a?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Chinese Tea':
      'https://plus.unsplash.com/premium_photo-1674406481284-43eba097a291?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Chocolate Toast':
      'https://images.unsplash.com/photo-1693858326799-3299d7317f69?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Chrysanthemum Tea':
      'https://images.unsplash.com/photo-1605540443725-7e216f615d9f?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    Cocoa:
      'https://images.unsplash.com/photo-1765710686877-f7c433d88936?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    Coffee:
      'https://plus.unsplash.com/premium_photo-1675435644687-562e8042b9db?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Coffee with Milk':
      'https://images.unsplash.com/photo-1517701550927-30cf4ba1dba5?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Cream Crackers (2 pcs)':
      'https://images.unsplash.com/photo-1690983318341-598b223c6560?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Egg Sandwich (Wholemeal)':
      'https://images.unsplash.com/photo-1528736235302-52922df5c122?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'French Toast':
      'https://images.unsplash.com/photo-1584776296944-ab6fb57b0bdd?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Ginger Tea':
      'https://images.unsplash.com/photo-1682530016907-7cb3ad54338e?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Half Boiled Egg (Omega)':
      'https://images.unsplash.com/photo-1617611647086-bccca8c2cf84?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Ham & Cheese Sandwich (Wholemeal)':
      'https://images.unsplash.com/photo-1641848421637-713a3eb9c6cc?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    Horlicks:
      'https://plus.unsplash.com/premium_photo-1694481100261-ab16523c4093?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Iced Cocoa':
      'https://images.unsplash.com/photo-1661529548674-8dae0330fe04?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Iced Coffee':
      'https://images.unsplash.com/photo-1629688825560-917b9727c15b?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Iced Milk Tea':
      'https://plus.unsplash.com/premium_photo-1726804881341-bfc9554ad94f?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Iced Tea':
      'https://images.unsplash.com/photo-1556679343-c7306c1976bc?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Kaya Toast':
      'https://images.unsplash.com/photo-1666599028410-115757583069?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Peanut Toast':
      'https://plus.unsplash.com/premium_photo-1701210418970-a869aa8eb39f?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Strawberry Toast':
      'https://images.unsplash.com/photo-1557925923-5dfbb22c50ca?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    Tea: 'https://images.unsplash.com/photo-1571934811356-5cc061b6821f?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Tea with Milk':
      'https://images.unsplash.com/photo-1602326785052-247022d73194?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Toasted Bread':
      'https://images.unsplash.com/photo-1637376516923-e88d431a677d?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Toasted Wholemeal Bread':
      'https://images.unsplash.com/photo-1612827788868-c8632040ab64?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Tuna Sandwich (Wholemeal)':
      'https://images.unsplash.com/photo-1678969405738-323f9acb3c18?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'American Breakfast':
      'https://images.unsplash.com/photo-1768634003098-9d5848d3b93f?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Beef Steak (Add-on)':
      'https://images.unsplash.com/photo-1627852909750-7136ef49ace6?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Beef Steak Rice':
      'https://images.unsplash.com/photo-1682566509605-b5bb1ef7eac2?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Beef Steak Set':
      'https://images.unsplash.com/photo-1659881981676-33ab127152c0?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Beef Steak Spaghetti':
      'https://plus.unsplash.com/premium_photo-1723575632700-f58f9322db42?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Cheese Fries':
      'https://images.unsplash.com/photo-1584378868074-1ebfd5a636c7?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Cheese Sausage':
      'https://plus.unsplash.com/premium_photo-1723914067668-43b6d0bdcf2f?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Chicken Burger':
      'https://images.unsplash.com/photo-1703575571928-41241f289cce?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Chicken Chop (Add-on)':
      'https://plus.unsplash.com/premium_photo-1661288485340-bb1f957002fd?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Chicken Chop Rice':
      'https://images.unsplash.com/photo-1599354607451-b02f5093d1fd?q=80&w=1074&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Chicken Chop Set':
      'https://images.unsplash.com/photo-1653982151807-a2ee87286ae1?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Chicken Chop Spaghetti':
      'https://images.unsplash.com/photo-1722268217256-0c0f5a9703ac?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Chicken Cutlet (Add-on)':
      'https://images.unsplash.com/photo-1651103719849-1d7362c37ee1?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Chicken Cutlet Rice':
      'https://images.unsplash.com/photo-1698931351680-edb46f3ff75e?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Chicken Cutlet Set':
      'https://images.unsplash.com/photo-1653983483420-5bbd23c89cbf?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Chicken Cutlet Spaghetti':
      'https://plus.unsplash.com/premium_photo-1787292946603-7c0dcb38e824?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Chicken Nugget (5) Spaghetti':
      'https://images.unsplash.com/photo-1769690507359-98ad7820b1bb?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Chicken Nugget Rice':
      'https://images.unsplash.com/photo-1744968048879-2c79641429e4?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Chicken Sausage':
      'https://images.unsplash.com/photo-1624772398066-98584aa2f214?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Chicken Sausage Rice':
      'https://plus.unsplash.com/premium_photo-1692200698773-fd8509c8dfc9?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Chicken Sausage Spaghetti':
      'https://images.unsplash.com/photo-1589227365533-cee630bd59bd?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Fish & Chip Set':
      'https://images.unsplash.com/photo-1706711053549-f52f73a8960c?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Fish Fillet (Add-on)':
      'https://images.unsplash.com/photo-1792460237871-e2e750665404?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Fish Fillet Burger':
      'https://plus.unsplash.com/premium_photo-1664392182760-b1e2da62b7f7?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Fish Fillet Rice':
      'https://plus.unsplash.com/premium_photo-1668146932661-2c7e3608ec51?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Fish Fillet Spaghetti':
      'https://images.unsplash.com/photo-1623588724180-0c9daa8e53d7?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'French Fries':
      'https://images.unsplash.com/photo-1768215610440-fcb9631c7ee2?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Fried Egg':
      'https://images.unsplash.com/photo-1776596098440-970c4b417dd7?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Garlic Bread':
      'https://images.unsplash.com/photo-1761344788266-5f6957aeea33?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    Ham: 'https://plus.unsplash.com/premium_photo-1664391728401-632c929690b4?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Hash Brown':
      'https://plus.unsplash.com/premium_photo-1692309186779-a6cc130a265a?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Nuggets (5 pcs)':
      'https://images.unsplash.com/photo-1582981760753-b52aae38f237?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Onion Ring':
      'https://images.unsplash.com/photo-1639024471283-03518883512d?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Pop Corn Chicken':
      'https://images.unsplash.com/photo-1696265498747-efc4c0dd7b98?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Popcorn Chicken Spaghetti':
      'https://images.unsplash.com/photo-1644921504851-b8861be402ac?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    'Popcorn chicken & Rice':
      'https://images.unsplash.com/photo-1788090485545-26c4d90f9c9f?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    Salad:
      'https://images.unsplash.com/photo-1608032077018-c9aad9565d29?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
    Sauce:
      'https://images.unsplash.com/photo-1611516081814-55d97d5a7488?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
  };

  function getImageUrl(map, key, width, height) {
    const rawUrl = map[key];
    if (!rawUrl) return null;

    try {
      const url = new URL(rawUrl);
      if (width) url.searchParams.set('w', String(width));
      if (height) url.searchParams.set('h', String(height));
      if (width || height) url.searchParams.set('fit', 'crop');
      return url.toString();
    } catch {
      return rawUrl;
    }
  }

  window.MakanImages = {
    getStallImage(stallName, width = 600, height = 400) {
      return getImageUrl(STALL_IMAGES, stallName, width, height);
    },
    getItemImage(itemName, width = 400, height = 300) {
      return getImageUrl(ITEM_IMAGES, itemName, width, height);
    },
  };
})();
